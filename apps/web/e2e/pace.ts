import type { Page } from "@playwright/test";

/**
 * How many short steps the world takes in one picture (packages/world/src/pace.ts). A computer with no graphics chip
 * draws one or two pictures in a second. With one step in each a walk goes twenty times slower than for a player, and
 * with eight it goes nearly as fast.
 */
type Paced = { brainySteps?: number };
/**
 * Says so when the computer took the picture away from the page. The app begins again then, as on a phone, and whatever
 * was there a moment ago is gone: whoever reads a test that failed has to know that.
 */
export const tells = (page: Page) =>
  page.on("console", (m) => {
    if (/context (lost|restored)/i.test(m.text())) console.log(`the picture was taken away: ${m.text()}`);
  });
/** From the beginning, in every page that opens. */
export const quick = (page: Page) => {
  tells(page);
  return page.addInitScript(() => {
    (window as Paced).brainySteps = 8;
  });
};
/** From now on. Whoever holds the stick sees one picture at a time, so it takes fewer steps in each. */
export const pace = (page: Page, many: number) =>
  page.evaluate((n) => {
    (window as Paced).brainySteps = n;
  }, many);
