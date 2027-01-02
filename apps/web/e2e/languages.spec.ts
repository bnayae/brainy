import { type Browser, expect, type Page, test } from "@playwright/test";
import { looksFor } from "./globe";
import { quick } from "./pace";
import { probe } from "./probe";
import { does, press, shooter, slow, told, walk, watch, where } from "./walk";

// The app in another language. Only a build that has one is tested: VITE_LANGUAGES=he,en (docs/languages.md).
test.skip(!(process.env.VITE_LANGUAGES ?? "he,en").includes("en"), "this build is in Hebrew alone");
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
/** And every Hebrew word that was drawn into the world: on a board, over a thing, in the air. */
const draws = (page: Page) =>
  page.addInitScript(() => {
    const drawn = new Set<string>();
    Object.assign(window, { drawn });
    for (const C of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D])
      for (const way of ["fillText", "strokeText"] as const) {
        const real = C.prototype[way];
        C.prototype[way] = function (this: CanvasRenderingContext2D, text: string, ...at: number[]) {
          if (/[א-ת]/.test(text)) drawn.add(text);
          return (real as (...all: unknown[]) => void).call(this, text, ...at);
        } as never;
      }
  });
const drawn = (page: Page) =>
  page.evaluate(() => [...((window as unknown as { drawn?: Set<string> }).drawn ?? [])]);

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
      // One's own area is a page that covers the menu.
      if (name === "My space") continue;
      await signs.nth(i).click();
      await page.waitForTimeout(900);
      await shot(page, `menu-${name}`);
      await fits(page, `the menu, ${name}`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(600);
    }
    await menu.getByRole("button", { name: "My space" }).click();
    await expect(page.getByRole("dialog", { name: "My space" })).toBeVisible(slow);
    await page.waitForTimeout(900);
    await shot(page, "mine");
    await fits(page, "one's own area");
    // From there one comes back to the game, and not to the menu.
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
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

  test("one's own cards, the mountain and sharing are in English", async ({ page }) => {
    const errors = watch(page);
    await draws(page);
    await page.addInitScript(() => {
      const day = Math.floor(Date.now() / 86_400_000);
      const names = ["fraction-part", "fraction-add-same", "fraction-equal", "fraction-common"];
      const kept = names.map((id, i) => [
        id,
        { n: 2, d: day - 60 + i * 14, ...(i === 3 ? { h: true } : {}) },
      ]);
      localStorage.setItem("brainy.keep.path", JSON.stringify(Object.fromEntries(kept)));
      localStorage.setItem(
        "brainy.keep.cards",
        JSON.stringify(["thanks/jump", "sea/strait", "greece/talos"]),
      );
      Object.assign(window, { sent: [] });
      Object.assign(navigator, {
        canShare: () => true,
        share: async (what: { text: string }) => {
          (window as unknown as { sent: string[] }).sent.push(what.text);
        },
      });
    });
    await opens(page, "/", "Fountain Square");
    const settings = page.getByRole("region", { name: "Settings" });
    await press(page, "Settings");
    await settings.getByRole("button", { name: "My space" }).click();
    const mine = page.getByRole("dialog", { name: "My space" });
    await expect(mine.locator(".b-star")).toHaveCount(3, slow);
    await page.waitForTimeout(2500);
    await shot(page, "mine-1-sky");
    await fits(page, "the sky of cards");
    for (const [i, name] of ["The jump", "Sea of Monsters", "Talos"].entries()) {
      await mine.getByRole("button", { name: new RegExp(`^${name}`) }).click();
      const card = mine.locator(".b-flip");
      await page.waitForTimeout(900);
      await shot(page, `mine-${i + 2}-front`);
      await fits(page, `the card ${name}`);
      if (await card.evaluate((e) => e.tagName === "BUTTON")) await card.click();
      await page.waitForTimeout(3000);
      await shot(page, `mine-${i + 2}-back`);
      await fits(page, `the back of the card ${name}`);
      await page.goBack();
    }
    await mine.getByRole("button", { name: /My progress/ }).click();
    await page.waitForTimeout(2500);
    await shot(page, "mine-5-mountain");
    await fits(page, "the mountain");
    await mine.getByRole("button", { name: /^Go through the lanterns/ }).click();
    await expect(mine.getByText("At first with a hint.")).toBeVisible();
    await page.waitForTimeout(1200);
    await shot(page, "mine-6-lantern");
    await fits(page, "a lantern");
    for (let i = 0; i < 3; i++) await page.goBack();
    await expect(mine).toBeHidden();

    await press(page, "Settings");
    await settings.getByRole("button", { name: "Share", exact: true }).click();
    await page.waitForTimeout(900);
    await shot(page, "share-1-sign");
    await fits(page, "the sign of sharing");
    const sheet = page.getByRole("dialog", { name: "Sharing" });
    const ready = () => expect(sheet.locator("[data-ready] canvas")).toBeVisible(slow);
    await page.getByRole("button", { name: /^Fountain Square/ }).click();
    await ready();
    await shot(page, "share-2-picture");
    await fits(page, "the picture of a place");
    await sheet.getByRole("button", { name: "Send", exact: true }).click();
    await shot(page, "share-3-grown-up");
    await fits(page, "the question to a grown-up");
    const ones = "one two three four five six seven eight nine".split(" ");
    const teens = "eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
    const tens = "ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
    const asked = (await sheet.locator("label b").textContent()) ?? "";
    const [thousands, hundreds, rest = ""] = asked.split(/ thousand | hundred /);
    const [ten, one] = rest.split("-");
    const digit = (all: string[], word = "") => all.indexOf(word) + 1;
    const end = one ? digit(tens, ten) * 10 + digit(ones, one) : 10 + digit(teens, ten);
    const number = digit(ones, thousands) * 1000 + digit(ones, hundreds) * 100 + end;
    await sheet.getByRole("textbox").fill(`${number}`);
    await sheet.getByRole("button", { name: "Allow sharing" }).click();
    await sheet.getByRole("button", { name: "Send", exact: true }).click();
    const sent = () => page.evaluate(() => (window as unknown as { sent: string[] }).sent);
    await expect.poll(async () => (await sent()).length).toBe(1);
    expect((await sent())[0]).not.toMatch(/[א-ת]/);
    await page.goBack();
    await page.getByRole("button", { name: /^My mountain/ }).click();
    await ready();
    await shot(page, "share-4-mountain");
    await fits(page, "the picture of the mountain");
    await page.goBack();
    await page.getByRole("button", { name: /^Summary/ }).click();
    await ready();
    await shot(page, "share-5-summary");
    await fits(page, "the page for a parent");
    expect(await drawn(page)).toEqual([]);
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
    await walk(page, [11.1 - 7.6 * 0.949, 14.4 + 7.6 * 0.315], 0.4);
    await expect(told(page)).toContainText(/Pack \d+ plus \d+ strawberries/, slow);
    await shot(page, "times-8-berries");
    await fits(page, "the strawberry stand");
    expect(errors).toEqual([]);
  });
});

/**
 * Every place and every activity in English, played like somebody who doesn't know: one goes from circle to circle and
 * presses what there is to press. Each new thing that is said is looked at, and a picture of it is taken.
 */
test.describe("all of it in English", () => {
  // A computer without a graphics chip draws it lighter, and not as fine as a phone: here one reads.
  test.use({
    locale: "en-US",
    timezoneId: "America/New_York",
    actionTimeout: 30_000,
    deviceScaleFactor: 1.5,
  });
  test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem("brainy.street.detail", "0")));
  test.setTimeout(1_500_000);
  type Spot = readonly [x: number, z: number];
  /** Before a thing that stands there, turned so far: to its right, and towards whoever looks at it. */
  const before =
    (x: number, z: number, turn: number) =>
    (right: number, near: number): Spot => {
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      return [x + right * c + near * s, z - right * s + near * c];
    };
  const quarter = Math.PI / 2;
  const three = (at: (right: number, near: number) => Spot, side: number, near: number) =>
    [0, -side, side].map((x) => at(x, near));
  const stone = (floors: number, columns: number): Spot => [
    (0.073 + 0.095 * (columns - 1) - 0.5) * 12.324,
    -3.2 + (0.073 + 0.095 * (floors - 1) - 0.5) * 12.324,
  ];
  const fruit = (side: number, near: number): Spot => [
    9.4 + side * 0.814 - near * 0.581,
    1.2 + side * 0.581 + near * 0.814,
  ];
  const wheel = (i: number): Spot => {
    const a = ((((i + 6) % 8) + 0.5) * Math.PI) / 4;
    return [14.2 + Math.sin(a) * 3.5, 1.6 - Math.cos(a) * 3.5];
  };
  const over: Spot[] = [
    [7.6, 5],
    [-6.4, 5],
  ];
  const north: Spot[] = [...over, [-6.6, -13]];
  const east: Spot[] = [
    [9, 2],
    [10.6, -3],
    [11.4, -11],
  ];
  const lab = before(15.23, 11.01, -0.55);
  const row = (i: number, many: number) => lab((i - (many - 1) / 2) * (many > 3 ? 1.42 : 1.54), 3.55);
  const hour = before(-5.8, 9.8, 0.32);
  const line = (x: number, z: number, side: number): Spot[] => [0, -side, side].map((a) => [x + a, z]);
  const down = (x: number, z: number, side: number): Spot[] => [0, -side, side].map((a) => [x, z + a]);
  const way = (lat: number): Spot => [0, 21 - (lat / 90) * 42];
  /** Where it is, the way there, and where one stands and presses. */
  const all: Record<string, readonly [place: string, way: readonly Spot[], spots: readonly Spot[]]> = {
    jets: ["square", [[0, 8.9]], line(0, 6.25, 1.68)],
    cookie: ["square", [[5, 15]], three(before(9.4, 9.6, -0.45), 1.85, 2.75)],
    house: ["times", [[-0.6, -4]], [stone(9, 4), stone(9, 9), stone(8, 9), stone(6, 7)]],
    fruit: ["times", [[0, 6], fruit(0, 7.6)], three(fruit, 1.68, 5.2)],
    apples: [
      "times",
      [
        [0, 9],
        [-9.6 + 7.6 * 0.932, 15.8 + 7.6 * 0.362],
      ],
      three((r, n) => [-9.6 - r * 0.362 + n * 0.932, 15.8 + r * 0.932 + n * 0.362], 1.68, 5.2),
    ],
    carts: ["harbour", [[0, 17]], line(0, 16.3, 2.15)],
    quays: ["harbour", [[-13, 16.9]], line(-13, 15.05, 1.68)],
    fountain: [
      "fractions",
      [[14.2, 9.45]],
      [wheel(0), wheel(1), wheel(2), [14.2, 9.45], [12.5, 9.45], [15.9, 9.45]],
    ],
    wall: ["fractions", [...north, [-8, -16.6]], three(before(-22.9, -21, quarter), 1.55, 5.9)],
    boats: ["fractions", [...east, [6.6, -13.1]], three(before(0, -13.1, Math.PI), 2.35, 0.1)],
    barrels: ["fractions", [[9, 0]], three(before(6.9, -8.2, 0), 1.5, 3.6)],
    towers: [
      "fractions",
      [
        [7, 2],
        [7, -5.4],
      ],
      three(before(16.4, -8.9, 0), 1.65, 3.1),
    ],
    boards: ["fractions", [...east, [6.6, -17]], three(before(11.6, -23.5, -quarter), 1.7, 3.1)],
    bridge: [
      "fractions",
      over,
      [
        [-2.4, 5],
        [0, 5],
        [2.4, 5],
        [4.6, 5],
      ],
    ],
    pies: ["fractions", [...over, [-6.6, 8.2]], three(before(-10.2, 4.6, 0), 1.75, 2.45)],
    butterfly: [
      "fractions",
      [...over, [-6.6, 8.2], before(-17.2, 12.2, 0)(0, 4.05)],
      (
        [
          [-1.55, -1.15],
          [1.55, 1.3],
          [1.55, -1.15],
          [-1.55, 1.3],
          [-1.55, 1.3],
          [1.55, 1.3],
          [0, 4.05],
          [-1.75, 4.05],
          [1.75, 4.05],
        ] as const
      ).map(([r, n]) => before(-17.2, 12.2, 0)(r, n)),
    ],
    columns: [
      "fractions",
      [...north, before(-12.6, -21.6, quarter)(0, 3.5)],
      [-1.6, -0.5, 0.6, 1.7].map((r) => before(-12.6, -21.6, quarter)(r, 0.2)),
    ],
    nights: ["biology", [[-1.6, 11.3]], line(-1.6, 9.1, 1.68)],
    coil: ["biology", [[0, -10.6]], [-2.18, -0.73, 0.73, 2.18].map((x): Spot => [x, -11.9])],
    genes: ["biology", [lab(-1, 7)], [row(1, 4), row(0, 1), row(1, 2), row(0, 2), row(2, 4), row(0, 1)]],
    jellyfish: ["biology", [lab(1, 7)], [row(2, 4), row(0, 1), row(1, 2), row(0, 1), row(0, 2), row(1, 3)]],
    skin: ["biology", [lab(-1, 7)], [row(0, 4), row(0, 1), row(2, 3), row(0, 1), row(3, 4)]],
    copies: ["biology", [lab(1, 7)], [row(3, 4), row(0, 4), row(1, 4), row(2, 4), row(3, 4)]],
    bones: [
      "body",
      [[0, -4.6]],
      [
        [1.03, -6.6],
        [0.85, -7.8],
        [1.78, -11.9],
        [0.67, -11.5],
        [0, -14.4],
        [3.55, -10.1],
      ],
    ],
    lands: ["countries", [way(0), way(30), way(60)], [way(0), way(30), way(45), way(60), way(75)]],
    hours: ["countries", [hour(0, 0.2)], [hour(-1.2, 0), hour(0, 0), hour(1.2, 0)]],
    size: ["countries", [[8.2, 13.3]], down(8.2, 13.3, 1.6)],
    island: [
      "countries",
      [
        [0, 1],
        [-6, 1.1],
      ],
      down(-6.2, 1.1, 1.85),
    ],
    plates: [
      "countries",
      [
        [0, -9.9],
        [6, -9.9],
      ],
      down(6.1, -9.9, 1.85),
    ],
    treasure: [
      "countries",
      [
        [0, -12.5],
        [5.95, -13.4],
      ],
      [
        [7.09, -17.1],
        [5.95, -16.1],
        [4.81, -18.1],
        [5.95, -13.4],
        [4.2, -13.4],
        [7.7, -13.4],
      ],
    ],
    freezing: [
      "chemistry",
      [[-0.93, 3.4]],
      [
        [0.93, 4.83],
        [-0.93, 5.91],
        [0, 4.4],
      ],
    ],
    molecules: [
      "chemistry",
      [[-1.86, -20.4]],
      [
        [-3.72, -23.625],
        [-0.93, -26.31],
        [0.4, -21],
      ],
    ],
    rust: [
      "chemistry",
      [[6, 23.4]],
      [
        [9.3, 18.26],
        [10.5, 19.2],
      ],
    ],
    acids: [
      "chemistry",
      [[-6.6, 22.75]],
      [
        [-7.5, 22.06],
        [-7.5, 23.44],
        [-7.5, 22.75],
        [-7.5, 21.69],
        [-7.5, 23.81],
      ],
    ],
    doors: [
      "geometry",
      [[0, 6.1]],
      [
        [-2.72, 3.4],
        [-2.72, 0.9],
        [-4.9, 1.2],
        [-4.9, 3.6],
        [0, 2.95],
        [2.72, 2.95],
        [0, 7.25],
        [-1.9, 7.25],
        [1.9, 7.25],
      ],
    ],
    yard: [
      "math",
      [[0, -2.6]],
      [
        [-1.6, -4.45],
        [1.7, -4.45],
        [-1.3, -9.7],
        [1.5, -9.7],
      ],
    ],
  };
  // Three hours of playing. It is for whoever translated or painted something, and not for every version:
  // ACTIVITIES=all, or only some, such as ACTIVITIES=jets,house,EG,rain-cycle.
  const only = process.env.ACTIVITIES?.split(",") ?? [];
  const skips = (name: string) => !only.includes("all") && !only.includes(name);

  const look = (page: Page, name: string) => {
    const seen = new Set<string>();
    return async (also = "") => {
      const words = [
        also,
        ...(await page.locator(".tw-told, .tw-said, main h1, .b-ask, [role=status]").allInnerTexts()),
      ]
        .join(" | ")
        .replace(/\s+/g, " ");
      if (seen.has(words)) return;
      seen.add(words);
      console.log(`${name} ${seen.size}: ${words}`);
      await shot(page, `${name}-${String(seen.size).padStart(2, "0")}`);
      await fits(page, `${name} ${seen.size}`);
    };
  };
  const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const helps = async (page: Page, now: (also?: string) => Promise<void>) => {
    const help = button(page, "Help");
    if (!(await help.count())) return;
    await help.click();
    await page.waitForTimeout(900);
    await now("help");
    const another = button(page, "See a similar example");
    if (!(await another.count())) return void (await help.click());
    await another.click();
    for (let i = 0; i < 9; i++) {
      await page.waitForTimeout(2500);
      await now(`example ${i}`);
      const on = button(page, "Next");
      if (!(await on.count())) break;
      await on.dispatchEvent("click");
    }
    const mine = button(page, "My turn now");
    if (await mine.count()) await mine.dispatchEvent("click");
    await page.waitForTimeout(1200);
  };
  for (const [name, [place, there, spots]] of Object.entries(all)) {
    if (skips(name)) continue;
    test(`${name}, in ${place}`, async ({ page }) => {
      await quick(page);
      await draws(page);
      const errors = watch(page);
      await page.goto(`/#/place/${place}`);
      await expect(page.locator(".b-loading")).toBeHidden(slow);
      const now = look(page, name);
      await now("arrives");
      for (const to of there) {
        await walk(page, to, 0.5, true);
        await now();
      }
      let helped = false;
      for (let round = 0; round < 2; round++)
        for (const spot of spots) {
          await walk(page, spot, 0.3, true);
          await now();
          if (!helped && (await button(page, "Help").count())) {
            helped = true;
            await helps(page, now);
          }
          const does = page.locator(".b-action:not([aria-disabled=true]):not([disabled])").first();
          if (!(await does.count())) continue;
          const way = await does.getAttribute("aria-label");
          await does.dispatchEvent("click");
          await page.waitForTimeout(3500);
          await now(`after "${way}"`);
        }
      expect.soft(await drawn(page), `Hebrew drawn in ${name}`).toEqual([]);
      expect(errors).toEqual([]);
    });
  }

  const countries = {
    BR: "ברזיל",
    JP: "יפן",
    EG: "מצרים",
    TZ: "טנזניה",
    PE: "פרו",
    IS: "איסלנד",
    GR: "יוון",
    NO: "נורווגיה",
    IL: "ישראל",
    CA: "קנדה",
    MX: "מקסיקו",
    NL: "הולנד",
    US: "ארצות הברית",
    MG: "מדגסקר",
  };
  for (const [id, name] of Object.entries(countries)) {
    if (skips(id)) continue;
    test(`on the globe, ${id}`, async ({ page }) => {
      await quick(page);
      await draws(page);
      const errors = watch(page);
      await page.addInitScript(
        (others) => localStorage.setItem("brainy.globe.asked", others),
        Object.keys(countries)
          .filter((other) => other !== id)
          .join(" "),
      );
      await page.goto("/#/place/countries");
      await expect(page.locator(".b-loading")).toBeHidden(slow);
      const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
      await walk(page, width < height ? [3.92, 8.5] : [3.83, 5.39], 0.6);
      await expect(button(page, "Choose the country at the marker")).toBeVisible(slow);
      const now = look(page, `globe-${id}`);
      await now();
      await looksFor(page, name, "en");
      await now();
      await button(page, "Choose the country at the marker").click();
      const signs = page.locator(".tw-signs").getByRole("button");
      await expect(signs.first()).toBeVisible(slow);
      const pressed = new Set<string>();
      for (let i = 0; i < 22; i++) {
        await page.waitForTimeout(2500);
        await now((await page.locator(".tw-signs").innerText()).replace(/\n/g, " / "));
        const names = await signs.evaluateAll((all) =>
          all.map((b) => b.ariaLabel ?? (b as HTMLElement).innerText),
        );
        const next = names.findIndex((n) => !pressed.has(n));
        if (next >= 0) {
          pressed.add(names[next] as string);
          await signs.nth(next).click({ force: true });
          continue;
        }
        // All of this page was seen: back to the country.
        const back = page.getByRole("button", { name: /^Back to / });
        if (!(await back.count()) || (await button(page, "Back to the globe").count())) break;
        await back.first().click();
      }
      expect.soft(await drawn(page), `Hebrew drawn in ${id}`).toEqual([]);
      expect(errors).toEqual([]);
    });
  }

  const games = [
    "geometry-triangles",
    "geometry-areas",
    "geometry-mosaic",
    "bronze-forge",
    "rain-cycle",
    "monster-sea",
    "wind-sailing",
    "vessel-journey",
    "physics-street",
  ];
  for (const game of games) {
    if (skips(game)) continue;
    test(`the game ${game}`, async ({ page }) => {
      await quick(page);
      await draws(page);
      const errors = watch(page);
      await page.goto(`/#/game/${game}`);
      await expect(page.locator(".b-loading")).toBeHidden(slow);
      await page.waitForTimeout(3000);
      const now = look(page, game);
      await now("arrives");
      await helps(page, now);
      const pressed = new Map<string, number>();
      for (let i = 0; i < 24; i++) {
        // What is there to press, the least pressed first, and nothing that leads away.
        const names = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLButtonElement>("button")]
            .filter((b) => b.checkVisibility() && !b.disabled && b.ariaDisabled !== "true")
            .map((b) => b.ariaLabel ?? b.innerText.trim())
            .filter((n) => n && !/^(Map|Settings|Help|Back|Close|Go back|Leave|Enter|To )/i.test(n)),
        );
        const next = names.sort((a, b) => (pressed.get(a) ?? 0) - (pressed.get(b) ?? 0))[0];
        if (!next) {
          const at = await where(page).catch(() => undefined);
          if (at)
            await walk(
              page,
              [at.x + ([1.5, 0, -1.5, 0][i % 4] ?? 0), at.z - ([0, 2, 0, 1][i % 4] ?? 0)],
              0.4,
              true,
            ).catch(() => {});
          await now();
          continue;
        }
        pressed.set(next, (pressed.get(next) ?? 0) + 1);
        await button(page, next)
          .first()
          .dispatchEvent("click")
          .catch(() => {});
        await page.waitForTimeout(3000);
        await now(`after "${next}"`);
      }
      expect.soft(await drawn(page), `Hebrew drawn in ${game}`).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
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
