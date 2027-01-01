/** A point on the ground, in metres: x to the right, and y away from the player. */
type Spot = readonly [x: number, y: number];
/** A line on the ground that says where to look. It is drawn from `from` to `to`, so it also has a direction. */
export interface Mark {
  lines: { from: Spot; to: Spot }[];
  /** The side that it runs along, on its outer side. Without it the line lies inside. */
  side?: "near" | "far" | "left" | "right";
  /** It cuts in two, and doesn't measure anything. */
  cut?: boolean;
}
/** One line after another, in the order of the numbers. Another `again` shows them from the start. */
export interface Trace {
  marks: readonly Mark[];
  again: number;
}
/** A piece of a calculation. `order` is which line on the ground belongs to it, from 0. */
export interface Token {
  text: string;
  order: number | null;
}

/** The marks belong to the numbers of a calculation, from left to right. A number without a line has null. */
export function tokensOf(math: string, marks: readonly (Mark | null)[] = []): Token[] {
  let number = 0;
  let order = 0;
  return math
    .split(/(\d+)/)
    .filter(Boolean)
    .map((text) => ({ text, order: /\d/.test(text) && marks[number++] ? order++ : null }));
}
const traces = new WeakMap<object, Mark[]>();
/** Only those that are drawn. The same list gives the same one again, so nothing starts from the beginning by itself. */
export function drawnOf(marks: readonly (Mark | null)[]): Mark[] {
  const have = traces.get(marks) ?? marks.filter((m) => m !== null);
  traces.set(marks, have);
  return have;
}
/** What a calculation comes to. It has only whole numbers, + − × : and brackets, all of it written here. */
export function comesTo(math: string): number {
  const parts = math.match(/\d+|[-+−×:()]/g) ?? [];
  let i = 0;
  const one = (): number => {
    if (parts[i] !== "(") return Number(parts[i++]);
    i++;
    const n = sum();
    i++;
    return n;
  };
  const times = (): number => {
    let n = one();
    while (parts[i] === "×" || parts[i] === ":") n = parts[i++] === "×" ? n * one() : n / one();
    return n;
  };
  const sum = (): number => {
    let n = times();
    while (parts[i] === "+" || parts[i] === "−") n = parts[i++] === "+" ? n + times() : n - times();
    return n;
  };
  return sum();
}
