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
test.use({ bypassCSP: true });
test("the square", async ({ page, context }) => {
  test.setTimeout(900_000);
  await page.addInitScript(() => localStorage.setItem("brainy.street.level", "0"));
  const other = await context.newPage();
  await page.bringToFront();
  await page.goto("/#/game/world-journey");
  await expect(page.locator(".wj-ask h2")).toHaveText("מסביב לעולם ב-80 יום", { timeout: 180_000 });
  await page.getByRole("button", { name: "הלאה" }).click();
  await page.waitForTimeout(3000);
  const run = async (name: string, css: string) => {
    const tag = await page.addStyleTag({ content: css || "x{}" });
    let bad = 0;
    for (let i = 0; i < 6; i++) {
      await page.getByRole("button", { name: i % 2 ? "ימים" : "הים", exact: true }).click();
      await page.waitForTimeout(700);
      const all = await corners(page, other);
      const wrong = all.filter((r) => r.slice(1).some((v) => Number(v) > 25));
      bad += wrong.length;
      if (wrong.length) console.log(`SQUARE ${name} ${i} ${JSON.stringify(wrong)}`);
    }
    console.log(`SQUARES ${name}: ${bad} wrong of 6 looks`);
    await tag.evaluate((e: Element) => e.remove());
  };
  for (const round of [1, 2]) {
    await run(`as it is ${round}`, "");
    await run(
      `without filter ${round}`,
      ".tw-points button, .tw-points [data-seen]::after { filter: none !important }",
    );
  }
});
