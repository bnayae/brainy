/** The colour of each element, the same all over the app: first what chemists are used to, and then what it looks like. */
export const INK: Record<string, string> = {
  H: "#ffffff",
  O: "#ff8272",
  C: "#d3d7de",
  N: "#9db0ff",
  Au: "#ffd75e",
  Fe: "#ffa27a",
  // As on the wall of the elements, only as light as letters over the world have to be.
  Cu: "#e2bc93",
  Sn: "#b8c4c4",
  Na: "#d3a9f8",
  Cl: "#79f679",
  Mg: "#a8f04a",
  Zn: "#b9b8e0",
  Ag: "#dfe3ea",
  S: "#ffe96b",
};
/** A piece of a formula. `low`: a small number that stands lower. What is between two materials has no colour. */
export interface Piece {
  text: string;
  colour?: string;
  low: boolean;
}
/** The pieces of a formula: Fe2O3 is Fe, a small 2, O and a small 3, each in the colour of its element. Cu + Sn is a mixture, and 40 only a number. Words stay whole, so that
 * they are read from the right. */
export function pieces(formula: string): Piece[] {
  if (/[א-ת]/.test(formula)) return [{ text: formula, low: false }];
  return [...formula.matchAll(/([A-Z][a-z]?|\))(\d*)|[^A-Za-z\d)]+|\d+/g)].flatMap(
    ([all, element, count]): Piece[] => {
      if (!element) return [{ text: all, low: false }];
      const one = { text: element, colour: INK[element], low: false };
      return count ? [one, { text: count, colour: INK[element], low: true }] : [one];
    },
  );
}
