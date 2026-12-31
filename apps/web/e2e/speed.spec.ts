import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { through, toGate } from "./gate";
import { choose } from "./menu";
import { look, probe, type Seen } from "./probe";

/** An ordinary mobile network, and a phone four times slower than this computer. docs/speed.md says why these. */
const NET = { offline: false, latency: 100, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 };
const FREE = { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 };
const slow = { timeout: 90_000 };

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
  await m.step("open");
  await m.net(false);

  await page.getByRole("button", { name: /^הגג האמצעי/ }).click();
  await expect(page.locator(".b-action")).toHaveAttribute("aria-disabled", "false", slow);
  await page.locator(".b-action").click();
  await expect(page.getByText(/^(נכון!|לא הפעם)/)).toBeVisible(slow);
  await page.waitForTimeout(1500);
  await m.step("first throw");

  await page.getByRole("button", { name: "הגדרות" }).click();
  const robot = page.waitForResponse(/bot.*\.glb$/, slow);
  await choose(page, "דמות", "הבונה");
  await robot;
  await page.waitForTimeout(2500);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await m.step("another character");

  await page.waitForTimeout(6000);
  await m.step("ahead");
  for (const time of ["first", "second", "third"]) {
    await toGate(page);
    await m.step(`${time}: at the gate`);
    await through(page);
    await m.step(`${time}: the stage`);
    await page.waitForTimeout(6000);
    await m.step(`${time}: on the stage`);
    await page.getByRole("button", { name: "חזרה" }).click();
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(page.getByRole("button", { name: /^הגג האמצעי/ })).toBeVisible(slow);
    await page.waitForTimeout(1500);
    await m.step(`${time}: the street again`);
  }
  mkdirSync("shots", { recursive: true });
  writeFileSync("shots/speed.json", JSON.stringify(m.steps, null, 1));
});
