import { Lay, type LayBegun, layPack, type Pair } from "../../logic";
import json from "../../packs/lay.json";

export { default as LayView } from "./Lay";
export { mouthOf } from "./soft";

/** All of it comes only when one goes in: what is asked, the words, and the page itself. */
export function begin(pairs: readonly Pair[], saved?: unknown): Lay {
  const pack = layPack.parse(json);
  const old = (saved as { lay?: LayBegun } | null | undefined)?.lay;
  return new Lay(pack.items, [...pack.words, ...pairs.flatMap((p) => [p.want, p.got])], old);
}
