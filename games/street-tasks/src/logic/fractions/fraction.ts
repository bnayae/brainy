/** A part of a whole: `of` equal parts, and `n` of them. */
export interface Fraction {
  n: number;
  of: number;
}
export const fraction = (n: number, of: number): Fraction => ({ n, of });

const shared = (a: number, b: number): number => (b ? shared(b, a % b) : Math.abs(a));
/** The same amount in the fewest parts. */
export function simplest({ n, of }: Fraction): Fraction {
  const by = shared(n, of) || 1;
  return { n: n / by, of: of / by };
}
/** The same amount, and not the same way of writing it. */
export const same = (a: Fraction, b: Fraction) => a.n * b.of === b.n * a.of;
/** Less than zero when the first one is smaller. */
export const compare = (a: Fraction, b: Fraction) => a.n * b.of - b.n * a.of;
/** How many of these smaller parts it takes, and null when it can't be told in them. */
export function inParts({ n, of }: Fraction, parts: number): number | null {
  const many = (n * parts) / of;
  return Number.isInteger(many) ? many : null;
}
