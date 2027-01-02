import { alike } from "@brainy/game-sdk";
import { type Country, sizeOf } from "./earth";
import type { Land } from "./lands";
import { farOf } from "./size";

/** What lies nearer than this to what is asked for would show it too, in kilometres. */
export const ASIDE = 3000;
/** Another country, on which one sees how one is found. What is asked for is far from it, or one would see that too. */
export function another(
  lands: readonly Land[],
  wanted: string,
  country: (id: string) => Country | undefined,
  turn = 0,
): Land | null {
  const own = lands.find((l) => l.id === wanted);
  const at = country(wanted)?.at;
  if (!own || !at) return null;
  const size = ({ id }: Land) => {
    const c = country(id);
    return c ? -sizeOf(c) : 0;
  };
  const far = ({ id }: Land) => farOf(country(id)?.at ?? at, at);
  const tells = (l: Land) => (far(l) < ASIDE ? [l.id, wanted] : [l.id]);
  return alike(lands, own, { answer: ({ id }) => id, tells, size }, turn);
}
