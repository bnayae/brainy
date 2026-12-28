import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("packages/ui/src/tokens.css", "utf8");
const color = (name: string) => {
  const hex = css.match(new RegExp(`--${name}: #([0-9a-f]{6});`))?.[1];
  if (!hex) throw new Error(`No color ${name}`);
  return [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
};
const light = (name: string) => {
  const [r = 0, g = 0, b = 0] = color(name).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi = 0, lo = 0] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test.each([
  ["ink", "paper"],
  ["ink", "surface"],
  ["ink-soft", "paper"],
  ["on-primary", "primary"],
  ["on-sun", "sun"],
  ["right", "right-soft"],
  ["wrong", "wrong-soft"],
])("%s is readable on %s", (text, back) => {
  expect(contrast(text, back)).toBeGreaterThanOrEqual(4.5);
});
