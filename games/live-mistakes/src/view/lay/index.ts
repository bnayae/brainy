import { Lay, type LayBegun, layPack, type Pair } from "../../logic";
import json from "../../packs/lay.json";

export { default as LayView } from "./Lay";
export { mouthOf } from "./soft";

/**
 * All of it comes only when one goes in: what is asked, the words, and the page itself. `all`: also what is still in review,
 * for the tests.
 */
export function begin(pairs: readonly Pair[], saved?: unknown, all = false): Lay {
  const pack = layPack.parse(json);
  const old = (saved as { lay?: LayBegun } | null | undefined)?.lay;
  const sets = pack.items.filter((s) => all || !s.waits);
  return new Lay(sets, [...pack.words, ...pairs.flatMap((p) => [p.want, p.got])], old);
}
