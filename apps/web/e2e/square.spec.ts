import { expect, type Page, test } from "@playwright/test";

/** How light the corners of every side point are next to the picture under it: 0 is the same. */
async function corners(page: Page, other: Page) {
  const boxes = await page.evaluate(() =>
    [...document.querySelectorAll(".tw-points button, header button")].map((e) => {
      const b = e.getBoundingClientRect();
      return [b.x, b.y, b.width, b.height, e.getAttribute("aria-label")] as const;
    }),
  );
  const shot = (await page.screenshot()).toString("base64");
  await page
    .addStyleTag({ content: ".tw-points, header { visibility: hidden !important }" })
    .then((s) => s.evaluate((e: Element) => (e.id = "gone")));
  const bare = (await page.screenshot()).toString("base64");
  await page.evaluate(() => document.getElementById("gone")?.remove());
  return other.evaluate(
    async ([shot, bare, boxes, wide]) => {
      const read = async (b: string) => {
        const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${b}`)).blob());
        const c = new OffscreenCanvas(i.width, i.height).getContext(
          "2d",
        ) as OffscreenCanvasRenderingContext2D;
        c.drawImage(i, 0, 0);
        return { c, k: i.width / wide };
      };
      const [a, b] = [await read(shot), await read(bare)];
      const at = (s: typeof a, x: number, y: number) =>
        s.c
          .getImageData(x * s.k, y * s.k, 1, 1)
          .data.slice(0, 3)
          .reduce((p, q) => p + q, 0) / 3;
      return boxes.map(([x, y, w, h, name]) => [
        name,
        ...[
          [1.5, 1.5],
          [w - 1.5, 1.5],
          [1.5, h - 1.5],
          [w - 1.5, h - 1.5],
        ].map(([p = 0, q = 0]) => Math.round(at(a, x + p, y + q) - at(b, x + p, y + q))),
      ]);
    },
    [shot, bare, boxes, page.viewportSize()?.width ?? 360] as const,
  );
}
const look = process.env.LOOK ?? "";
test.use({ bypassCSP: true, screenshot: "off" });
test("the square", async ({ page, context }) => {
  test.setTimeout(900_000);
  await page.addInitScript(() => localStorage.setItem("brainy.street.level", "0"));
  const other = await context.newPage();
  await page.bringToFront();
  let bad = 0;
  for (let n = 0; n < 6; n++) {
    await page.goto("about:blank");
    await page.goto("/#/game/world-journey");
    await expect(page.locator(".wj-ask h2")).toHaveText("מסביב לעולם ב-80 יום", { timeout: 180_000 });
    if (look === "box") await page.addStyleTag({ content: ".tw-points button { filter: none !important; box-shadow: 0 1px 6px var(--halo) !important }" });
    await page.getByRole("button", { name: "הלאה" }).click();
    await page.waitForTimeout(3000);
    for (const name of ["הים", "הים", "ימים"]) {
      await page.getByRole("button", { name, exact: true }).click();
      await page.waitForTimeout(700);
      const wrong = (await corners(page, other)).filter((r) => r.slice(1).every((v) => Number(v) > 35));
      bad += wrong.length;
      if (wrong.length) console.log(`SQUARE ${n} ${name} ${JSON.stringify(wrong)}`);
    }
  }
  console.log(`SQUARES ${look} ${process.env.FLAGS}: ${bad} in 18 looks`);
});
