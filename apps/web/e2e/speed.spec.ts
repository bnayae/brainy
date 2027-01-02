import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { through, toGate } from "./gate";
import { looksFor } from "./globe";
import { byMap, choose } from "./menu";
import { filled, look, probe, type Seen, settled } from "./probe";
import { walk } from "./walk";

/** An ordinary mobile network, and a phone four times slower than this computer. docs/speed.md says why these. */
const NET = { offline: false, latency: 100, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 };
const FREE = { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 };
const slow = { timeout: 90_000 };
const budget = JSON.parse(readFileSync(new URL("../../../budgets.json", import.meta.url), "utf8")) as {
  open: { kb: number; files: number; seconds: number };
  arrive: { kb: number };
  picture: { calls: number; triangles: number; world: number };
  memory: { graphics: number; code: number; grows: number };
};
/** Written down for every step, and all that is too much is told at once. */
const within = (what: string, is: number, most: number) =>
  expect.soft(is, `${what}: ${most} is the most (budgets.json, docs/speed.md)`).toBeLessThanOrEqual(most);

interface Step extends Seen {
  name: string;
  /** Kilobytes that came over the network, and how many files. What the browser kept isn't counted. */
  kb: number;
  files: number;
}

/** Goes through the app and writes down what every step costs. */
async function measure(page: Page, what: string) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  const names = new Map<string, string>();
  const kept = new Set<string>();
  let came: { name: string; kb: number }[] = [];
  cdp.on("Network.requestWillBeSent", (e) => names.set(e.requestId, e.request.url));
  cdp.on("Network.requestServedFromCache", (e) => kept.add(e.requestId));
  cdp.on("Network.responseReceived", (e) => e.response.fromDiskCache && kept.add(e.requestId));
  cdp.on("Network.loadingFinished", (e) => {
    const name = names.get(e.requestId)?.split("/").pop() || "index.html";
    if (!kept.has(e.requestId) && e.encodedDataLength) came.push({ name, kb: e.encodedDataLength / 1000 });
  });
  const steps: Step[] = [];
  page.on("console", (m) => m.type() !== "log" && console.log(`${m.type()}: ${m.text()}`));
  page.on("pageerror", (e) => console.log(`error: ${e.stack}`));
  return {
    steps,
    net: async (on: boolean) => {
      await cdp.send("Network.emulateNetworkConditions", on ? NET : FREE);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: on ? 4 : 1 });
    },
    step: async (name: string): Promise<Step> => {
      const seen = await look(page);
      const files = came;
      came = [];
      const step = {
        name,
        kb: Math.round(files.reduce((a, f) => a + f.kb, 0)),
        files: files.length,
        ...seen,
      };
      steps.push(step);
      // Also when something is too much, or fails later.
      mkdirSync("shots", { recursive: true });
      writeFileSync(`shots/speed-${what}.json`, JSON.stringify(steps, null, 1));
      console.log(
        `${JSON.stringify(step)}\n    ${files.map((f) => `${f.name} ${Math.round(f.kb)}`).join(", ")}`,
      );
      return step;
    },
  };
}

/** What holds at every step. */
function every(steps: Step[], most: number) {
  for (const s of steps) {
    within(`draw calls in one picture (${s.name})`, s.calls, budget.picture.calls);
    within(`triangles in one picture (${s.name})`, s.triangles, most);
    within(`megabytes on the graphics chip (${s.name})`, s.textures + s.shapes, budget.memory.graphics);
    within(`megabytes that the code holds (${s.name})`, s.heap, budget.memory.code);
    // The street that one leaves stays until the next one is ready, with nothing left in it but a picture.
    within(`places that are still held (${s.name})`, s.screens, s.name.endsWith("at the gate") ? 2 : 1);
  }
}
/** Whoever goes back and forth gets the memory of a place back. */
function returns([first, again]: [Step[], Step[]]) {
  first.forEach((s, i) => {
    within(
      `more megabytes the second time (${s.name})`,
      (again[i]?.textures ?? 0) - s.textures,
      budget.memory.grows,
    );
  });
}
const ready = async (page: Page) => {
  await expect(page.locator(".b-loading")).toBeVisible(slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
};

/** How long it takes until one can play, in a browser that has nothing of it yet. */
async function opening(browser: Browser, url: string) {
  const { viewport, deviceScaleFactor, isMobile, hasTouch, locale } = test.info().project.use;
  const context = await browser.newContext({ viewport, deviceScaleFactor, isMobile, hasTouch, locale });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await probe(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", NET);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto(url);
  await ready(page);
  const { ready: ms } = await look(page);
  await context.close();
  return ms / 1000;
}
/**
 * The computers of CI differ, and a slow one takes twice as long over the same thing. So when it took too long, what is
 * on main is opened on this very computer too, in turns, and only whoever is slower than that is too slow. Now and then
 * one opening stands still for four seconds, on either side, so each side opens five times and the middle one counts.
 */
async function opens(browser: Browser, here: string, seconds: number) {
  const base = process.env.SPEED_BASE;
  if (seconds <= budget.open.seconds || !base)
    return within("seconds until one can play", seconds, budget.open.seconds);
  const now: number[] = [];
  const before: number[] = [];
  for (let i = 0; i < 5; i++) {
    now.push(await opening(browser, here));
    before.push(await opening(browser, base));
  }
  const middle = (all: number[]) => [...all].sort((a, b) => a - b)[2] as number;
  console.log(`it took ${seconds} s. In turns on this computer, now: ${now}, on main: ${before}`);
  within("seconds until one can play, beside main on the same computer", middle(now), middle(before) * 1.1);
}

test("what it costs to open, and to go from place to place", async ({ page }) => {
  test.setTimeout(1_500_000);
  const m = await measure(page, "world");
  await probe(page);
  await m.net(true);
  await page.goto("/");
  await ready(page);
  const open = await m.step("open");
  // What one sees through the gates is asked for once one can already walk.
  const [bytes, files] = await page.evaluate((ready) => {
    const all = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const first = all.filter((f) => f.startTime < ready);
    return [first.reduce((sum, f) => sum + f.transferSize, 0), first.length];
  }, open.ready);
  within("kilobytes until one can play", Math.round(bytes / 1000), budget.open.kb);
  within("files until one can play", files, budget.open.files);
  await m.net(false);
  // What one sees through the gates comes after one can already walk.
  await page.waitForTimeout(6000);
  await m.step("through the gates");
  // And so do the other powers of the character.
  await settled(page);
  await m.step("the other powers");

  const rounds: Step[][] = [];
  for (const time of ["first", "second"]) {
    if (time === "first") {
      // The sign over the gate to the words. The player sends its power there, and runs.
      await page.mouse.click(311, 352);
      await expect(page.locator(".tw-said")).toHaveText("רצים אל רחוב המילים");
      await page.waitForTimeout(3000);
      const sent = await m.step("first: the power to a sign");
      within("programs of the graphics chip that the power waited for", sent.built, 0);
    }
    // The player goes to the window of the fractions, and breaks it.
    await page.getByRole("button", { name: "מפה", exact: true }).click();
    await page.getByRole("dialog", { name: "מפה" }).getByRole("button", { name: "אזור השברים" }).click();
    // The second time the player is in a hurry, and all of the glass goes at once.
    if (time === "second") {
      const enter = page.getByRole("button", { name: "לשבור את החלון" });
      await enter.click({ timeout: 200_000 });
      await enter.click();
    }
    // Without a graphics chip a picture takes half a second, and the four blows take many of them.
    await expect(page).toHaveURL(/#\/place\/fractions$/, { timeout: 450_000 });
    // It came while the player ran.
    await m.step(`${time}: at the gate`);
    await expect(page.getByRole("heading", { name: "אזור השברים", exact: true })).toBeVisible(slow);
    await expect(page.locator(".tw-canvas")).toHaveCount(1, slow);
    const arrived = await m.step(`${time}: the fractions`);
    within("kilobytes that arriving at the next place waits for", arrived.kb, budget.arrive.kb);
    await byMap(page, "כיכר המזרקה");
    await expect(page.getByRole("heading", { name: "כיכר המזרקה", exact: true })).toBeVisible(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    // It is there when one can walk in it.
    await expect(page.locator(".b-stick"))
      .toBeVisible(slow)
      .catch(async (e) => {
        console.log(page.url(), await page.locator("body").innerText());
        throw e;
      });
    await filled(page);
    rounds.push([arrived, await m.step(`${time}: the square again`)]);
  }
  every(m.steps, budget.picture.world);
  returns(rounds as [Step[], Step[]]);
  // Last, with nothing else open: a 3D world that is still drawn takes the computer from whoever is measured.
  const [browser, here] = [page.context().browser() as Browser, new URL("/", page.url()).href];
  await page.close();
  await opens(browser, here, open.ready / 1000);
});

test("what it costs to play, and to go from game to game", async ({ page }) => {
  test.setTimeout(400_000);
  const m = await measure(page, "games");
  await probe(page);
  await page.goto("/#/game/geometry-triangles");
  await ready(page);
  await m.step("the street");

  // The other powers of the character come while one looks around, and nobody waits for them.
  await settled(page);
  await m.step("the other powers");
  await page.getByRole("button", { name: /^הגג האמצעי/ }).click();
  await expect(page.locator(".b-action")).toHaveAttribute("aria-disabled", "false", slow);
  await page.locator(".b-action").click();
  await expect(page.getByText(/^(נכון!|לא הפעם)/)).toBeVisible(slow);
  await page.waitForTimeout(1500);
  const thrown = await m.step("first throw");
  within("programs of the graphics chip that the first throw waited for", thrown.built, 0);

  await page.getByRole("button", { name: "הגדרות" }).click();
  const robot = page.waitForResponse(/bot.*\.glb$/, slow);
  await choose(page, "דמות", "הבונה");
  await robot;
  await page.waitForTimeout(2500);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await m.step("another character");

  // By now the next place came ahead by itself, while one played.
  const rounds: Step[][] = [];
  for (const time of ["first", "second"]) {
    await toGate(page);
    await m.step(`${time}: at the gate`);
    await through(page);
    const arrived = await m.step(`${time}: the stage`);
    within("kilobytes that arriving at the next place waits for", arrived.kb, budget.arrive.kb);
    await page.waitForTimeout(6000);
    // On a slow computer the last picture is still on its way then, and the second visit would seem to keep more.
    await filled(page);
    const stage = await m.step(`${time}: on the stage`);
    await byMap(page, "רחוב הגגות");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(page.getByRole("button", { name: /^הגג האמצעי/ })).toBeVisible(slow);
    await page.waitForTimeout(1500);
    rounds.push([stage, await m.step(`${time}: the street again`)]);
  }
  every(m.steps, budget.picture.triangles);
  returns(rounds as [Step[], Step[]]);
});

/**
 * Every street as it opens, and where one stands to play in it: that is where the most is drawn at once. A street or an
 * activity that is added gets its line here. Two that lie far apart are gone to from the beginning, with a # more for each.
 */
const streets: Record<string, readonly (readonly [what: string, x: number, z: number])[]> = {
  square: [
    ["the board", 5, 15],
    ["the jets", 0, 8.9],
  ],
  // Behind the board: all four doors at once, and right before the nearest.
  math: [
    ["the four doors", 0, -1],
    ["a door", -1.6, -4.45],
  ],
  times: [
    ["the house", -0.6, -4],
    ["the fruit stand", 4.98, 7.39],
  ],
  "times#": [["the apples", -2.52, 18.55]],
  "times##": [["the strawberries", 2.89, 16.03]],
  harbour: [
    ["the carts", 0, 16.3],
    ["the boats", -13, 16.9],
  ],
  fractions: [["the fountain", 9.4, 11]],
  biology: [
    ["on the way to the laboratory", 10.7, 16.5],
    ["the laboratory", 12.8, 13.7],
  ],
  "biology#": [["the ladder", 0, -10.6]],
  "biology##": [["the pots", -1.6, 11.3]],
  chemistry: [["the table", -6.6, 22.75]],
  countries: [
    ["the globe", 0, 14],
    ["the hours", -4.92, 12.46],
  ],
  "countries#": [["the map that lies", 8.2, 13.3]],
  "countries##": [
    ["far in", 0, -12.5],
    ["the treasure", 5.95, -13.4],
  ],
  "countries###": [
    ["on the way", 0, 1],
    ["the island", -6, 1.1],
    ["on the way back", 0, -4],
    ["beside the plates", 0, -9.9],
    ["the plates", 6, -9.9],
  ],
  geometry: [["the three doors", 0, 6.1]],
  body: [["the skeleton", 0, -4]],
  languages: [
    ["before the gate of the race by ear", -5.95, 14.1],
    ["the friend who talks", 5.95, 13.8],
  ],
  // Three friends show what happens now, and the week what happens every day.
  "languages#": [
    ["half way", 1, 8],
    ["what happens now", 0.9, -1],
    ["what happens every day", 1.55, -7.9],
  ],
  "languages##": [
    ["half way", 1, 8],
    ["before the friends", 0.9, -1],
    ["the bell", 4.4, -9.5],
    ["beyond it", 1.5, -12.6],
    ["what is done already", -4.8, -20.4],
  ],
};
for (const [id, spots] of Object.entries(streets))
  test(`what it costs to stand in a street: ${id}`, async ({ page }) => {
    test.setTimeout(600_000);
    const m = await measure(page, `street-${id}`);
    await probe(page);
    if (id.startsWith("languages"))
      await page.addInitScript(() => localStorage.setItem("brainy.language", "en"));
    await page.goto(`/#/place/${id.replaceAll("#", "")}`);
    await ready(page);
    await settled(page);
    await m.step(id);
    for (const [what, x, z] of spots) {
      await walk(page, [x, z]);
      // The camera comes round, and what is asked there comes up.
      await page.waitForTimeout(6000);
      await m.step(`${id}: ${what}`);
    }
    every(m.steps, budget.picture.world);
  });

// A condor in space flies over Peru and the canyon, and the animals of Madagascar move.
for (const [id, name] of [
  ["PE", "פרו"],
  ["US", "ארצות הברית"],
  ["MG", "מדגסקר"],
] as const)
  test(`what it costs when a country rises from the globe: ${id}`, async ({ page }) => {
    test.setTimeout(600_000);
    const m = await measure(page, `country-${id}`);
    await probe(page);
    const others = ["BR", "JP", "EG", "TZ", "PE", "IS", "GR", "NO", "IL", "CA", "MX", "NL", "US", "MG"];
    await page.addInitScript(
      (asked) => localStorage.setItem("brainy.globe.asked", asked),
      others.filter((other) => other !== id).join(" "),
    );
    await page.goto("/#/place/countries");
    await ready(page);
    await settled(page);
    await walk(page, [3.92, 8.5], 0.6);
    await looksFor(page, name);
    await page.waitForTimeout(3000);
    await m.step(`${id}: the globe`);
    await page.getByRole("button", { name: "לבחור את המדינה שבסימן", exact: true }).click();
    await expect(page.locator(".tw-signs").getByRole("button", { name: "הדגל והבירה" })).toBeVisible(slow);
    await page.waitForTimeout(4000);
    await look(page);
    await page.waitForTimeout(8000);
    await m.step(`${id}: its landscape`);
    every(m.steps, budget.picture.world);
  });

test("what it costs to stand in the room of potions, and to come back to it", async ({ page }) => {
  test.setTimeout(600_000);
  const m = await measure(page, "potions");
  await probe(page);
  const rounds: Step[][] = [];
  for (const time of ["first", "second"]) {
    await page.goto("/#/game/potions");
    await ready(page);
    await settled(page);
    await page.waitForTimeout(3000);
    rounds.push([await m.step(`${time}: the room`)]);
    if (time === "second") break;
    await byMap(page, "רחוב הכימיה");
    await expect(page).toHaveURL(/#\/place\/chemistry$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
  }
  every(m.steps, budget.picture.triangles);
  returns(rounds as [Step[], Step[]]);
});

test("what it costs to stand before the two mirrors, and to come back to them", async ({ page }) => {
  test.setTimeout(600_000);
  const m = await measure(page, "mirrors");
  await probe(page);
  await page.addInitScript(() => localStorage.setItem("brainy.language", "en"));
  await page.goto("/#/game/live-mistakes");
  await ready(page);
  await settled(page);
  const rounds: Step[][] = [];
  for (const time of ["first", "second"]) {
    await page.waitForTimeout(3000);
    const hall = await m.step(`${time}: the hall`);
    // Close to a mouth there is the most to draw: the cheek is clear, and one sees all that is behind it.
    await page.getByRole("button", { name: "להתקרב אל הפה" }).click();
    await page.waitForTimeout(5000);
    const near = await m.step(`${time}: close to a mouth`);
    rounds.push([hall, near]);
    await page.getByRole("button", { name: "לחזור לאולם" }).click();
    if (time === "second") break;
    await byMap(page, "רחוב המילים");
    await expect(page).toHaveURL(/#\/place\/languages$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await page.goto("/#/game/live-mistakes");
    await expect(page.locator(".lm-ask")).toBeVisible(slow);
  }
  every(m.steps, budget.picture.triangles);
  returns(rounds as [Step[], Step[]]);
});

test("what it costs to run in the race by ear, and to come back to it", async ({ page }) => {
  test.setTimeout(600_000);
  const m = await measure(page, "race");
  await probe(page);
  await page.addInitScript(() => localStorage.setItem("brainy.language", "en"));
  type Runs = HTMLCanvasElement & { where?(): { phase: string } };
  const until = (phase: string) =>
    expect
      .poll(() => page.evaluate(() => document.querySelector<Runs>(".er-canvas")?.where?.().phase), {
        timeout: 200_000,
        intervals: [100],
      })
      .toBe(phase);
  await page.goto("/#/game/ear-race");
  await ready(page);
  await settled(page);
  const rounds: Step[][] = [];
  for (const time of ["first", "second"]) {
    const waits = await m.step(`${time}: before the race`);
    await page.getByRole("button", { name: "להתחיל" }).click();
    // Both words and whoever calls them are there, and the houses of two streets.
    await until("meets");
    const meets = await m.step(`${time}: one hears both words`);
    await until("asks");
    rounds.push([waits, meets, await m.step(`${time}: before the circles`)]);
    if (time === "second") break;
    await byMap(page, "רחוב המילים");
    await expect(page).toHaveURL(/#\/place\/languages$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await page.goto("/#/game/ear-race");
    await expect(page.getByRole("button", { name: "להתחיל" })).toBeVisible(slow);
  }
  // One runs along a whole open street, with its houses on both sides, so it is counted as a street and not as a game in a
  // room: 172 thousand triangles, and the square draws up to 336 (docs/speed.md, 2027-01-02).
  every(m.steps, budget.picture.world);
  returns(rounds as [Step[], Step[]]);
});
