import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("packages/ui/src/tokens.css", "utf8");
const looks = [...css.matchAll(/^\[data-look="([\w-]+)"\] \{/gm)].map((m) => m[1] as string);
const block = (look: string) => {
  const text = css.split(`[data-look="${look}"] {`)[1]?.split("\n}")[0];
  if (!text) throw new Error(`No look ${look}`);
  return text;
};
const color = (look: string, name: string) => {
  const hex = block(look).match(new RegExp(`--${name}: #([0-9a-f]{6});`))?.[1];
  if (!hex) throw new Error(`No color ${name} in ${look}`);
  return [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
};
const light = (look: string, name: string) => {
  const [r = 0, g = 0, b = 0] = color(look, name).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (look: string, a: string, b: string) => {
  const [hi = 0, lo = 0] = [light(look, a), light(look, b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const pairs = [
  ["ink", "paper"],
  ["ink", "surface"],
  ["ink-soft", "paper"],
  ["ink-soft", "surface"],
  ["on-primary", "primary"],
  ["on-sun", "sun"],
  ["right", "right-soft"],
  ["wrong", "wrong-soft"],
  ["picked", "picked-soft"],
  ...["over", "hard", "peek", "some"].map((n) => ["on-visit", `visit-${n}`] as const),
  ...["learn", "mine", "share", "place", "character", "sound", "look", "language", "find"].map(
    (n) => ["on-sign", `sign-${n}`] as const,
  ),
  ["on-sign-tips", "sign-tips"],
  ["on-slat", "slat"],
  ["on-slat-on", "slat-on"],
] as const;

test.each(looks.flatMap((look) => pairs.map(([a, b]) => [look, a, b] as const)))(
  "%s: %s is readable on %s",
  (look, text, back) => {
    expect(contrast(look, text, back)).toBeGreaterThanOrEqual(4.5);
  },
);

/** A colour that is seen through, over a grey as light as this. */
const over = (look: string, name: string, back: number) => {
  const [r = 0, g = 0, b = 0, much = 1] = (
    block(look)
      .match(new RegExp(`--${name}: rgb\\((.*)\\);`))?.[1]
      ?.match(/[\d.]+/g) ?? []
  ).map(Number);
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const mix = [r, g, b].map((c) => lin((c / 255) * much + back * (1 - much)));
  return 0.2126 * (mix[0] ?? 0) + 0.7152 * (mix[1] ?? 0) + 0.0722 * (mix[2] ?? 0);
};
// The pavement of the city and the bright field are about this light, and the stage is nearly black. The words over the
// world are bold and at least 19 px, and have a shadow besides.
test.each([
  ["city", 0.05],
  ["city", 0.8],
  ["sketch", 0],
  ["sketch", 1],
] as const)("%s: words over the world are readable on a grey of %s", (look, back) => {
  const [hi = 0, lo = 0] = [light(look, "over-ink"), over(look, "shade", back)].sort((x, y) => y - x);
  expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(4.5);
});

test("all looks define the same names", () => {
  const names = (look: string) => [...block(look).matchAll(/^\s+(--[\w-]+):/gm)].map((m) => m[1]).sort();
  expect(looks.length).toBeGreaterThan(1);
  for (const look of looks) expect(names(look)).toEqual(names(looks[0] as string));
});

/** How light a grey becomes behind the veil. Without the blur, which only brings the lightest and the darkest closer. */
const veiled = (look: string, back: number) => {
  let c = back;
  for (const [, what, much] of (block(look).match(/--veil: (.*);/)?.[1] ?? "").matchAll(/(\w+)\(([\d.]+)/g)) {
    if (what === "brightness") c *= Number(much);
    if (what === "contrast") c = (c - 0.5) * Number(much) + 0.5;
    c = Math.min(1, Math.max(0, c));
  }
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
test.each(looks)("%s: a lot to read is readable over the world, whatever is behind it", (look) => {
  for (const back of [0, 1]) {
    const [hi = 0, lo = 0] = [light(look, "ink"), veiled(look, back)].sort((x, y) => y - x);
    expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(4.5);
  }
});
