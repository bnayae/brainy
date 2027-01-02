import { readFileSync } from "node:fs";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
/** The words of every shelf of the stall, in their order. */
export const shelves: Record<string, string[]> = read("../../../packages/world/model/things/shelves.json");

/** In the page, before it opens: English was chosen, and every word of these is known. */
export const knows = (ids: string[]) => {
  localStorage.setItem("brainy.language", "en");
  localStorage.setItem("brainy.words.en", JSON.stringify(Object.fromEntries(ids.map((id) => [id, 2]))));
};
/** All that one knows who is about to get to this shelf. */
export const before = (shelf: string) =>
  Object.keys(shelves)
    .slice(0, Object.keys(shelves).indexOf(shelf))
    .flatMap((s) => shelves[s] as string[]);
