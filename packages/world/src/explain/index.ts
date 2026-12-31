import { INK } from "../town/lab/elements";
import type { Explanation } from "./explanation";

export type { Explanation, Line } from "./explanation";
export { Talk } from "./talk";

// Whatever lies in assets/explain is an explanation: what is written, and a conversation to listen to. Another recording,
// with other voices, is only another file there, written by tools/explain/record.py. The sound is loaded when somebody listens.
const said = import.meta.glob<Explanation>("../../assets/explain/*.json", { import: "default" });
const files = import.meta.glob<string>("../../assets/explain/*.mp3", {
  eager: true,
  import: "default",
  query: "?url",
});
const idOf = (path: string) => path.slice(path.lastIndexOf("/") + 1, path.lastIndexOf("."));

/** By the name of what has come about: what is said about it, and where its sound is. */
export const explanations: ReadonlyMap<string, { words(): Promise<Explanation>; file?: string }> = new Map(
  Object.entries(said).map(([path, words]) => [
    idOf(path),
    { words, file: files[path.replace(/json$/, "mp3")] },
  ]),
);

/** The pieces of a formula: Fe2O3 is Fe, a small 2, O and a small 3, each in the colour of its element. */
export function pieces(formula: string): { text: string; colour?: string; low: boolean }[] {
  return [...formula.matchAll(/([A-Z][a-z]?)(\d*)/g)].flatMap(([, element = "", count]) => {
    const one = { text: element, colour: INK[element], low: false };
    return count ? [one, { text: count, colour: INK[element], low: true }] : [one];
  });
}
