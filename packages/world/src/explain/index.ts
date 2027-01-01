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

/** By the name of what has come about: what is said about it, and where its sound is. */
export const explanations: ReadonlyMap<string, { words(): Promise<Explanation>; file?: string }> = new Map(
  Object.entries(said).map(([path, words]) => [
    idOf(path),
    { words, file: files[path.replace(/json$/, "mp3")] },
  ]),
);
