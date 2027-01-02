import { type Item, nameOf, type Shape } from "./item";
import { ACUTE_TO, type Angles, type Kind, OBTUSE_FROM } from "./triangle";

/** No angle is sharper than this, or so open that nothing is left of the others. */
const LEAST = 20;
const MOST = 140;
const KINDS: readonly Kind[] = ["right", "obtuse", "acute"];

/** Every triangle that one may meet, by its kind and by where: what is asked in the test is never met in the practice. */
const ALL = (() => {
  const all: Record<Item["stage"], Record<Kind, Angles[]>> = {
    practice: { right: [], obtuse: [], acute: [] },
    test: { right: [], obtuse: [], acute: [] },
  };
  for (let a = LEAST; a <= 60; a++)
    for (let b = a; b <= 90; b++) {
      const c = 180 - a - b;
      if (c < b || c > MOST) continue;
      const kind = c === 90 ? "right" : c >= OBTUSE_FROM ? "obtuse" : c <= ACUTE_TO ? "acute" : null;
      if (kind) all[a % 2 ? "test" : "practice"][kind].push([a, b, c]);
    }
  return all;
})();
/** The triangles of one kind, from the sharpest corner to those that are nearly alike on all sides. */
export const trianglesOf = (stage: Item["stage"], kind: Kind): readonly Angles[] => ALL[stage][kind];

export const shuffled = <T>(all: readonly T[], random: () => number): T[] =>
  all
    .map((v) => [random(), v] as const)
    .sort((x, y) => x[0] - y[0])
    .map((x) => x[1]);

/** What a round takes its triangles from. `taken`: those that are in it already. `other`: one that wasn't there lately. */
export interface From {
  taken: Set<string>;
  other(from: readonly Angles[], name: (angles: Angles) => string): Angles;
  random(): number;
}
/** One triangle on a house, or turned in any way. */
function thing(kind: Kind, stage: Item["stage"], stand: Item["stand"], from: From): Shape {
  const all = trianglesOf(stage, kind);
  const free = all.filter((a) => !from.taken.has(nameOf(a)));
  const one = from.other(free.length ? free : all, nameOf);
  from.taken.add(nameOf(one));
  const [a, b, c] = shuffled(one, from.random) as Angles;
  if (stand === "statue") return { angles: [a, b, c], turn: Math.floor(from.random() * 360) };
  // A roof can't hang over the side of its house, so what is wide stands at its top.
  return { angles: a > 90 ? [b, c, a] : b > 90 ? [a, c, b] : [a, b, c] };
}
/** One task: a triangle of each kind, in any order, and the kind to look for. */
export function make(ask: Kind, stage: Item["stage"], stand: Item["stand"], from: From): Item {
  const things = shuffled(KINDS, from.random).map((kind) => thing(kind, stage, stand, from));
  return { stage, stand, ask, things: things as Item["things"] };
}
/** So many kinds to ask for: all of them come before one comes again. */
export function asks(many: number, random: () => number): Kind[] {
  const all: Kind[] = [];
  while (all.length < many) all.push(...shuffled(KINDS, random));
  return all.slice(0, many);
}
