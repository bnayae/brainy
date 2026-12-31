import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { through, toGate } from "./gate";
import { choose } from "./menu";
import { look, probe, type Seen, settled } from "./probe";

/** An ordinary mobile network, and a phone four times slower than this computer. docs/speed.md says why these. */
const NET = { offline: false, latency: 100, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 };
const FREE = { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 };
const slow = { timeout: 90_000 };
const budget = JSON.parse(readFileSync(new URL("../../../budgets.json", import.meta.url), "utf8")) as {
  open: { kb: number; files: number; seconds: number };
  arrive: { kb: number };
  picture: { calls: number; triangles: number };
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
async function measure(page: Page) {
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
      writeFileSync("shots/speed.json", JSON.stringify(steps, null, 1));
      console.log(
        `${JSON.stringify(step)}\n    ${files.map((f) => `${f.name} ${Math.round(f.kb)}`).join(", ")}`,
      );
      return step;
    },
  };
}

test("what it costs to open, to play and to go from place to place", async ({ page }) => {
  test.setTimeout(400_000);
  const m = await measure(page);
  await probe(page);
  await m.net(true);
  await page.goto("/");
  await expect(page.locator(".b-loading")).toBeVisible(slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  const open = await m.step("open");
  within("kilobytes until one can play", open.kb, budget.open.kb);
  within("files until one can play", open.files, budget.open.files);
  within("seconds until one can play", open.ready / 1000, budget.open.seconds);
  await m.net(false);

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
    const stage = await m.step(`${time}: on the stage`);
    await page.getByRole("button", { name: "חזרה" }).click();
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(page.getByRole("button", { name: /^הגג האמצעי/ })).toBeVisible(slow);
    await page.waitForTimeout(1500);
    rounds.push([stage, await m.step(`${time}: the street again`)]);
  }
  for (const s of m.steps) {
    within(`draw calls in one picture (${s.name})`, s.calls, budget.picture.calls);
    within(`triangles in one picture (${s.name})`, s.triangles, budget.picture.triangles);
    within(`megabytes on the graphics chip (${s.name})`, s.textures + s.shapes, budget.memory.graphics);
    within(`megabytes that the code holds (${s.name})`, s.heap, budget.memory.code);
    within(`places that are still held (${s.name})`, s.screens, 1);
  }
  // Whoever goes back and forth gets the memory of a place back.
  const [first, again] = rounds as [Step[], Step[]];
  first.forEach((s, i) => {
    within(
      `more megabytes the second time (${s.name})`,
      (again[i]?.textures ?? 0) - s.textures,
      budget.memory.grows,
    );
  });
});
