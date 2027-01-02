import { writeFileSync, mkdirSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { showStick, where } from "./walk";
const slow = { timeout: 180_000 };
type Held = { hold?(): void; next?(ms: number): number };
test.use({ trace: "off" });
test("pictures at the pixels of the phone", async ({ page }) => {
  test.setTimeout(3_000_000);
  mkdirSync("film", { recursive: true });
  page.on("pageerror", (e) => console.log("ERROR", e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("SAYS", m.text().slice(0, 300)); });
  await page.addInitScript(() => {
    localStorage.setItem("brainy.street.hold", "3");
    (window as never as { brainySteps: number }).brainySteps = 8;
    const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
    let held = false, now = 0, n = 1e9;
    const all = new Map<number, FrameRequestCallback>();
    window.requestAnimationFrame = (f) => { if (held) { all.set(++n, f); return n; } return raf((t) => { now = t; if (held) { all.set(++n, f); return; } f(t); }); };
    window.cancelAnimationFrame = (i) => { if (!all.delete(i)) caf(i); };
    const w = window as never as Held;
    w.hold = () => { held = true; };
    w.next = (ms) => { now += ms; const go = [...all.values()]; all.clear(); for (const f of go) f(now); return go.length; };
  });
  const next = (ms = 100) => page.evaluate((m) => (window as never as Held).next?.(m), ms);
  let i = 0;
  const snap = async (name?: string) => {
    const b = await page.screenshot({ type: name ? "png" : "jpeg", ...(name ? {} : { quality: 95 }), animations: "allow" });
    writeFileSync(name ? `film/${name}.png` : `film/f${String(i++).padStart(4, "0")}.jpg`, b);
  };
  await page.goto("/#/game/electric-street");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await expect(page.locator(".es-ask h2")).toHaveText("מחזירים את האור לרחוב", slow);
  await page.waitForTimeout(6000);
  await page.evaluate(() => (window as never as Held).hold?.());
  await page.waitForTimeout(3000);
  const size = await page.evaluate(() => { const c = [...document.querySelectorAll("canvas")].map((e) => `${e.className} ${e.width}x${e.height}`); return `${devicePixelRatio} ${c.join(" ")}`; });
  console.log("SIZE", size);
  await showStick(page);
  const box = await page.locator(".b-stick").boundingBox();
  const [cx, cy] = box ? [box.x + box.width / 2, box.y + box.height / 2] : [0, 0];
  const t0 = Date.now();
  for (let k = 0; k < 4; k++) { await next(); await snap(); }
  console.log("A PICTURE TAKES", (Date.now() - t0) / 4);
  const go = async ([x, z]: readonly [number, number], near: number, film: boolean, most: number) => {
    await page.mouse.move(cx, cy); await page.mouse.down();
    for (let k = 0; k < most; k++) {
      const at = await where(page); if (!at) break;
      const [dx, dz] = [x - at.x, z - at.z], far = Math.hypot(dx, dz);
      if (far < near) break;
      const a = at.ahead - Math.atan2(dx, dz), much = far > 2 ? 0.9 : 0.45;
      await page.mouse.move(cx + Math.sin(a) * much * 40, cy - Math.cos(a) * much * 40);
      await next(); if (film) await snap();
    }
    await page.mouse.up();
    console.log("AT", JSON.stringify(await where(page)));
  };
  await go([-4.95, -2.5], 0.4, true, 130);
  for (let k = 0; k < 10; k++) { await next(); await snap(); }
  const close = page.getByRole("button", { name: "לסגור את המפסק", exact: true });
  await expect(close).toBeVisible(slow);
  await close.dispatchEvent("click");
  for (let k = 0; k < 150; k++) { await next(); await page.waitForTimeout(30); if (k % 2 === 0 || k < 60) await snap(); }
  await snap("upright");
  // Back into the lit street, and a look at the walk.
  await go([1.5, 7.0], 0.6, false, 130);
  for (let k = 0; k < 4; k++) await next();
  await go([0.9, 1.5], 0.6, false, 16);
  for (let k = 0; k < 12; k++) await next();
  await snap("walking");
  await go([-4.0, -1.5], 0.5, false, 9);
  await snap("walking-2");
});
