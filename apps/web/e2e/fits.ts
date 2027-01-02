import { expect, type Page } from "@playwright/test";

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
export async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const seen =
      "header .b-button, .wj-ask, .nb-ask, .nb-jelly, .tw-points button, .b-next > button, .b-frame .b-action, .b-stick, .b-amount, .b-door";
    const all = [...document.querySelectorAll(seen)]
      .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((e) => [e, e.getBoundingClientRect()] as const)
      .filter(([, b]) => b.width > 0);
    const name = (e: Element) => e.getAttribute("aria-label") ?? (e.className.toString() || e.tagName);
    for (const [i, [x, a]] of all.entries()) {
      if (a.left < 0 || a.right > innerWidth + 0.5 || a.top < 0 || a.bottom > innerHeight + 0.5)
        out.push(`${name(x)} is cut: ${[a.left, a.top, a.right, a.bottom].map(Math.round)}`);
      for (const [y, b] of all.slice(i + 1))
        if (
          a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          a.top < b.bottom - 1 &&
          b.top < a.bottom - 1 &&
          !x.contains(y) &&
          !y.contains(x)
        )
          out.push(`${name(x)} on ${name(y)}`);
    }
    for (const e of document.querySelectorAll("button")) {
      const b = e.getBoundingClientRect();
      if (b.width && Math.min(b.width, b.height) < 47.9 && e.checkVisibility())
        out.push(`${name(e)} is small`);
    }
    return out;
  });
  expect(wrong).toEqual([]);
}
