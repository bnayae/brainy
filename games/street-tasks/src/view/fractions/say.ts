import type { Fraction } from "../../logic";

/** A fraction in a line of words. The page draws it as in a book, one number over the other. */
export const over = ({ n, of }: Fraction) => `${n}⁄${of}`;
/** The same as `figures` reads it, for what is drawn in the street. */
export const plain = ({ n, of }: Fraction) => `${n}/${of}`;

const NAMES: Readonly<Record<number, readonly [one: string, many: string]>> = {
  2: ["חצי", "חצאים"],
  3: ["שליש", "שלישים"],
  4: ["רבע", "רבעים"],
  5: ["חמישית", "חמישיות"],
  6: ["שישית", "שישיות"],
  7: ["שביעית", "שביעיות"],
  8: ["שמינית", "שמיניות"],
  9: ["תשיעית", "תשיעיות"],
  10: ["עשירית", "עשיריות"],
};
/** The name of one such part, and of many: without a name of its own it is said with its number. */
export const one = (of: number) => NAMES[of]?.[0] ?? `1⁄${of}`;
export const many = (of: number) => NAMES[of]?.[1] ?? `חלקי ${of}`;
/** So many of them, in words that fit one as well. */
export const parts = (n: number) => (n === 1 ? "חלק אחד" : `${n} חלקים`);
/** For so many tasks it is also said what one does next. After that one knows, and the question mark says it again. */
export const SAYS = 3;
