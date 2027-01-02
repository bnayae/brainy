const PARTS: readonly (readonly [number, string])[] = [
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [1 / 2, "½"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
];
const near = (a: number, b: number) => Math.abs(a - b) < 1e-4;

/** Takes off the dust of the computing: 1.9999998 is 2, and a third is a third. */
export function clean(n: number): number {
  const whole = Math.round(n);
  if (near(n, whole)) return whole === 0 ? 0 : whole;
  for (const d of [2, 3, 4]) if (near(n * d, Math.round(n * d))) return Math.round(n * d) / d;
  return Math.round(n * 1e5) / 1e5;
}

/** A number as it is shown to a child: whole, or with a simple fraction. Anything else has no name here. */
export function say(n: number): string | null {
  const size = Math.abs(n);
  const whole = Math.floor(size + 1e-4);
  const rest = size - whole;
  const sign = n < 0 && !near(n, 0) ? "−" : "";
  if (near(rest, 0)) return `${sign}${whole}`;
  const part = PARTS.find(([v]) => near(v, rest));
  return part ? `${sign}${whole || ""}${part[1]}` : null;
}
