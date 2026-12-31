import type { Page } from "@playwright/test";

/** A sign of the menu, and then what hangs from it, one inside the other. */
export async function choose(page: Page, topic: string, ...names: string[]) {
  const menu = page.getByRole("region", { name: "הגדרות" });
  await menu.getByRole("button", { name: new RegExp(`^${topic}:`) }).click();
  for (const name of names)
    await menu
      .getByRole("group")
      .getByRole("button", { name: new RegExp(`^${name}`) })
      .click();
}

/** Signs swing and choices drop when they open, and only then is their size the real one. */
export const stand = (page: Page) =>
  page
    .getByRole("region", { name: "הגדרות" })
    .evaluate((m) => Promise.all(m.getAnimations({ subtree: true }).map((a) => a.finished)).then(() => {}));
