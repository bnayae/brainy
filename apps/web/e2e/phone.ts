import type { Page } from "@playwright/test";

// The Android app holds only what is needed at first (apps/web/later.json). Its side is played here: a file of a part
// that didn't come yet isn't there, as on the phone.
export type Fake = {
  here: string[];
  good: Record<string, () => void>;
  bad: Record<string, () => void>;
  say?(part: string, share: number): void;
};

/** A phone with these parts on it. What comes back is every file that was asked for and isn't there. */
export async function phone(page: Page, here: string[]) {
  const asked: string[] = [];
  await page.addInitScript((here) => {
    localStorage.setItem("brainy.street.detail", "0");
    // In a world that is drawn slowly a picture stands for several steps: pace.ts.
    Object.assign(window, { brainySteps: 4 });
    const fake: Fake = { here, good: {}, bad: {} };
    const Later = {
      here: async ({ part }: { part: string }) => ({ here: fake.here.includes(part) }),
      bring: ({ part }: { part: string }) =>
        new Promise<void>((good, bad) => {
          fake.good[part] = () => {
            fake.here.push(part);
            good();
          };
          fake.bad[part] = () => bad(new Error("no net"));
        }),
      addListener: (_: string, on: (e: { part: string; share: number }) => void) => {
        fake.say = (part, share) => on({ part, share });
      },
    };
    Object.assign(window, { fake, Capacitor: { Plugins: { Later } } });
  }, here);
  const parts: Record<string, string[]> = await (await page.request.get("/later.json")).json();
  await page.route("**/assets/**", async (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    const part = Object.keys(parts).find((p) => parts[p]?.includes(file));
    if (!part) return route.continue();
    if (
      await page
        .evaluate((p) => (window as unknown as { fake: Fake }).fake.here.includes(p), part)
        .catch(() => false)
    )
      return route.continue();
    asked.push(file);
    return route.fulfill({ status: 404 });
  });
  await page.goto("/");
  return asked;
}
