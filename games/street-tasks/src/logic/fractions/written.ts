/**
 * How many of a hundred lights something that is written is: "3/10" and "0.3" and "30%" are all 30. It may be more than all of
 * them, and it may not come out even.
 */
export function lightsIn(text: string): number {
  // As whole numbers, because 0.07 times a hundred isn't quite seven.
  if (text.endsWith("%")) return Number(text.slice(0, -1));
  const [n = "", of = ""] = text.split("/");
  if (of) return (Number(n) * 100) / Number(of);
  const [whole = "", after = ""] = text.split(".");
  return Number(whole) * 100 + Number(after.padEnd(3, "0")) / 10;
}
/** The other way round: so many lights as a decimal number, without a nought at its end, and as percents. */
export const decimal = (lights: number) => `${lights / 100}`;
export const percent = (lights: number) => `${lights}%`;
