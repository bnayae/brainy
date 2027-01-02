import type { Page } from "@playwright/test";

/** A sign of the menu, and then what hangs from it, one inside the other. */
export async function choose(page: Page, topic: string, ...names: string[]) {
  const menu = page.getByRole("region", { name: "הגדרות" });
  // After its name comes what is chosen there, if anything is. The small switch of the sound has the name of its sign.
  const sign = menu.getByRole("button", { name: new RegExp(`^${topic}(:|$)`) });
  await sign.and(menu.locator(".b-sign")).click();
  for (const name of names)
    await menu
      .getByRole("group")
      .getByRole("button", { name: new RegExp(`^${name}`) })
      .click();
}

/**
 * Signs swing and choices drop when they open, and only then is their size the real one. What moves for as long as one
 * listens is not waited for.
 */
export const stand = (page: Page) =>
  page.getByRole("region", { name: "הגדרות" }).evaluate((m) =>
    Promise.allSettled(
      m
        .getAnimations({ subtree: true })
        .filter((a) => a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished),
    ).then(() => {}),
  );

/** The door to help beside the settings, and one of the ways behind it. */
export async function help(page: Page, way: string) {
  await page.getByRole("button", { name: "עזרה" }).click();
  await page.getByRole("button", { name: way, exact: true }).click();
}

/** From inside a game to another place, by the map that is there in every game. */
export async function byMap(page: Page, title: string) {
  await page.getByRole("button", { name: "מפה", exact: true }).click();
  await page
    .getByRole("dialog", { name: "מפה" })
    .getByRole("button", { name: new RegExp(`^${title}`) })
    .click();
}
