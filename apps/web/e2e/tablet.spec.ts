import { expect, type Page, test } from "@playwright/test";
import { stand } from "./menu";
import { quick } from "./pace";
import { slow, watch } from "./walk";
import { send } from "./yard";

// Every screen on a tablet, upright and sideways: nothing is cut off, nothing lies on something else, and the thumbs have
// what they need. It measures where everything is. `TABLET_SHOWS=1`, in a try only, also writes each picture into the log.
const places = [
  "square",
  "times",
  "fractions",
  "harbour",
  "geometry",
  "biology",
  "languages",
  "countries",
  "chemistry",
  "body",
  "math",
].map((id) => `place/${id}`);
const games = [
  "geometry-triangles",
  "geometry-areas",
  "geometry-fields",
  "geometry-mosaic",
  "bronze-forge",
  "rain-cycle",
  "vessel-journey",
  "live-mistakes",
  "monster-sea",
  "wind-sailing",
  // Those that wait for an owner are only in a build that asks for them.
  ...(process.env.VITE_WAITING_GAMES ? ["world-journey", "neighbours"] : []),
].map((id) => `game/${id}`);

/** What lies over the world and has to stay apart from the others. */
const OVER = [
  "header h1",
  "header button",
  ".b-help-sign",
  ".b-settings",
  ".b-stick",
  ".b-action",
  ".b-change",
  ".b-door",
  ".b-door-next",
  ".b-others button",
  ".b-zoom button",
  ".b-amount",
  ".b-progress",
  ".ga-ask",
  ".ga-next",
  ".ms-ask",
  ".ws-ask",
  ".wj-ask",
  ".ws-rope",
  ".ws-helm",
  ".b-next",
  ".tw-told",
  ".b-tip[data-open] .b-tip-say",
  ".b-tip-sign",
];
/** What is wrong with the picture as it stands, in words. */
const wrongs = (page: Page) =>
  page.evaluate((over) => {
    const [w, h] = [innerWidth, innerHeight];
    const seen = (e: Element) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const say = (e: Element) =>
      `${e.tagName.toLowerCase()}.${e.classList[0] ?? ""} "${(e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 24)}"`;
    const at = (b: DOMRect) => [b.left, b.top, b.right, b.bottom].map(Math.round).join(",");
    const found: string[] = [];
    // Inside something that scrolls one gets to all of it.
    const scrolls = (e: Element | null): boolean =>
      !!e && (/(auto|scroll)/.test(getComputedStyle(e).overflow) || scrolls(e.parentElement));
    for (const e of document.querySelectorAll("button, h1, h2, h3, p, [role=slider], .b-panel")) {
      const b = e.getBoundingClientRect();
      if (!b.width || !seen(e) || b.width <= 2) continue;
      if (!scrolls(e.parentElement) && (b.left < -1 || b.top < -1 || b.right > w + 1 || b.bottom > h + 1))
        found.push(`cut off: ${say(e)} at ${at(b)}`);
      if (e.matches("button") && Math.min(b.width, b.height) < 47.9)
        found.push(`small: ${say(e)} ${Math.round(b.width)} x ${Math.round(b.height)}`);
      if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === "hidden")
        found.push(`its words are cut: ${say(e)}`);
    }
    // What covers the whole screen, such as the map, is the only thing there.
    const whole = document.querySelector("[role=dialog]") ?? document;
    const all = over.flatMap((name) => [...whole.querySelectorAll(name)]).filter(seen);
    for (const [i, x] of all.entries())
      for (const y of all.slice(i + 1)) {
        if (x.contains(y) || y.contains(x)) continue;
        const [a, b] = [x.getBoundingClientRect(), y.getBoundingClientRect()];
        if (!a.width || !b.width) continue;
        // Two circles may stand closer than the boxes around them.
        const [r, q] = [a, b].map((c) => (Math.abs(c.width - c.height) < 2 ? c.width / 2 : 0)) as [
          number,
          number,
        ];
        const apart = Math.hypot(a.left + r - b.left - q, a.top + r - b.top - q) > r + q - 1;
        if (r && q && apart) continue;
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
          found.push(`on each other: ${say(x)} ${at(a)} and ${say(y)} ${at(b)}`);
      }
    if (document.documentElement.scrollWidth > w + 1) found.push("the page scrolls sideways");
    return [...new Set(found)];
  }, OVER);

const shows = !!process.env.TABLET_SHOWS;
async function look(page: Page, name: string, all: string[]) {
  const found = await wrongs(page);
  all.push(...found.map((f) => `${name}: ${f}`));
  if (!shows) return;
  const size = test.info().project.name;
  console.log(`LOOK ${size} ${name} ${JSON.stringify(found)}`);
  const picture = await page.screenshot({ type: "jpeg", quality: 55 });
  const text = picture.toString("base64");
  const parts = text.match(/.{1,8000}/g) ?? [];
  for (const [i, part] of parts.entries())
    console.log(`PICTURE ${size} ${name} ${i}/${parts.length} ${part}`);
}

for (const [i, id] of [...places, ...games].entries())
  test(`${i % 4}: ${id} has all of it on a tablet`, async ({ page }) => {
    test.setTimeout(480_000);
    const errors = watch(page);
    await page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      localStorage.setItem("brainy.demo.geometry-mosaic", "body tail hip head tip leg");
    });
    await quick(page);
    await page.goto(`/#/${id}`);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await page.waitForTimeout(5000);
    const name = id.replace("/", "-");
    const all: string[] = [];
    await look(page, name, all);
    const settings = page.getByRole("button", { name: "הגדרות", exact: true });
    await settings.click(slow);
    await page.waitForTimeout(500);
    await stand(page);
    await look(page, `${name}-menu`, all);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(800);
    // What one sets an amount with has to be there as well, between the ground and the thumbs.
    if (id === "game/geometry-mosaic" || id === "game/geometry-areas") {
      await send(page, 7);
      await page.waitForTimeout(3000);
      await look(page, `${name}-aims`, all);
    }
    const map = page.getByRole("button", { name: "מפה", exact: true });
    if (i < 1 && (await map.count())) {
      await map.click(slow);
      await page.waitForTimeout(2500);
      await look(page, "map", all);
    }
    expect(errors).toEqual([]);
    if (!shows) expect(all).toEqual([]);
  });
