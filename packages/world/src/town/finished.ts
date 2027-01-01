import type { TownPlace } from "./places";

export type What = NonNullable<TownPlace["lying"]>;
const KEY = "brainy.done";
/** What was finished on this device, such as the mosaic: outside too it is seen as it was left. */
export function finished(to: string) {
  try {
    const all = new Set((localStorage.getItem(KEY) ?? "").split(" ").filter(Boolean));
    localStorage.setItem(KEY, [...all.add(to)].join(" "));
  } catch {
    // Where nothing can be kept, it is as it was at first.
  }
}
export function lyingMap({ to, map, done }: What) {
  try {
    if ((localStorage.getItem(KEY) ?? "").split(" ").includes(to)) return done;
  } catch {
    // As above.
  }
  return map;
}
