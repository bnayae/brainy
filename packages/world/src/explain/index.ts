import { language, languages } from "@brainy/language";
import type { Explanation } from "./explanation";

export { pieces } from "../town/lab/elements";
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

/**
 * By the name of what has come about: what is said about it, and where its sound is. A recording is in one language. That of
 * another one lies beside it, as air.en.json beside air.json, and until it is there nothing offers to explain.
 */
export const explainedIn = (now: string) =>
  new Map(
    Object.entries(said).flatMap(([path, words]) => {
      const [id = "", of = languages[0].id] = idOf(path).split(".");
      return of === now ? [[id, { words, file: files[path.replace(/json$/, "mp3")] }] as const] : [];
    }),
  );
export const explanations: ReadonlyMap<string, { words(): Promise<Explanation>; file?: string }> =
  explainedIn(language);
