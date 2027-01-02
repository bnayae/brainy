import { keeper } from "../keep";

const PREFIX = "brainy.keep.";
let old: Map<string, string> | undefined;

/**
 * What the streets remembered when the app opened, for the one time that the lanterns look for what was understood before
 * there were any. They come only after something happened, and by then the very first exercise may already have moved its
 * street up a level. Nothing is held once the lanterns have a memory of their own.
 */
export function holdOld() {
  old = undefined;
  try {
    if (localStorage.getItem(`${PREFIX}path`) !== null) return;
    old = new Map();
    for (const [key, value] of Object.entries({ ...localStorage }))
      if (key.startsWith(PREFIX)) old.set(key.slice(PREFIX.length), value);
  } catch {
    // A device that keeps nothing has nothing from before.
  }
}
/** What a street remembered then. Where nobody held it, what it remembers now. */
export function oldOf(keeps: string): unknown {
  if (!old) return keeper(keeps).read();
  try {
    return JSON.parse(old.get(keeps) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
}
export const dropOld = () => {
  old = undefined;
};
