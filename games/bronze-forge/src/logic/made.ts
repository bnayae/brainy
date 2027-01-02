import type { Mix } from "./alloy";
import type { Order } from "./order";
import { fill, type Script } from "./script";

/** What is given: how much of the first metal, how much of the second, or how much there should be of both. */
export const kinds = ["base", "extra", "total"] as const;
export type Kind = (typeof kinds)[number];
/** An exercise by its numbers alone. Its words come from the material. */
export interface Made {
  id: string;
  kind: Kind;
  /** So many whole sets of the recipe. */
  sets: number;
}

/** Everything that can be asked about a material and fits on the bench. `from`: the least sets. */
export function made({ id, thing, parts, most }: Script, from: number): Made[] {
  const top = Math.min(most.extra, Math.floor(most.base / parts));
  return kinds.flatMap((kind) =>
    Array.from({ length: top }, (_, i) => i + 1)
      // One part alone is said otherwise, and there is nothing to find in it.
      .filter((sets) => sets >= (kind === "extra" ? Math.max(2, from) : from))
      .map((sets) => ({ id: `${thing ? id : "made"}-${kind}-${given(parts, kind, sets)}`, kind, sets })),
  );
}
const given = (parts: number, kind: Kind, sets: number) =>
  ({ base: sets * parts, extra: sets, total: sets * (parts + 1) })[kind];

/** The numbers that the words of an exercise may use, and among them those that come out of real mistakes. */
function numbers(parts: number, kind: Kind, sets: number): Mix & Record<string, number> {
  const [base, extra, all] = [sets * parts, sets, sets * (parts + 1)];
  return {
    n: given(parts, kind, sets),
    sets,
    base,
    extra,
    all,
    parts,
    set: parts + 1,
    // Whoever adds the same to both, instead of multiplying both.
    added: base - parts,
    same: base - parts + 1,
    // Whoever adds the parts to the second metal.
    sum: extra + parts,
  };
}
/** A question of a test: one try, no hints and no why. */
export function testOf(script: Script, { id, kind, sets }: Made): Order {
  const { test } = script.words.make;
  if (!test) throw new Error(`No test about ${script.id}`);
  const { name, ask } = test;
  const all = numbers(script.parts, kind, sets);
  return { id, use: "test", name, ask: { [kind]: all.n }, say: fill(ask[kind], all), hints: [], sets: false };
}
const one = <T>(from: readonly T[], random: () => number) => from[Math.floor(random() * from.length)] as T;
/**
 * What is made once the giant is whole: another plate for him, or the thing of another material. It asks why in one of the
 * ways that fit these numbers. `first`: this thing was never made, so everything about it is tried, one after the other.
 */
export function plateOf(script: Script, made: Made, random: () => number, first = false): Order {
  const { id, kind, sets } = made;
  const { thing } = script;
  const all = numbers(script.parts, kind, sets);
  const { say, hints, why } = script.words.make[kind];
  const builds = script.orders.filter((o) => o.use === "build");
  const others = thing?.whys ?? builds.flatMap((o) => (o.always && o.why ? [o.why] : []));
  const asked = (first && others[0]) || one([why, ...others], random);
  const reasons = asked.reasons.map((r) => ({
    ...r,
    text: fill(r.text, all),
    draw: fill(r.draw, all),
    tell: fill(r.tell, all),
  }));
  for (let i = reasons.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [reasons[i], reasons[j]] = [reasons[j] as (typeof reasons)[0], reasons[i] as (typeof reasons)[0]];
  }
  const plate = thing ? null : one(builds, random);
  const tries = thing?.tries.map((_, i) => i) ?? [];
  return {
    id,
    ...(plate
      ? { use: "build", plate: plate.plate, name: plate.name }
      : { use: "thing", name: thing?.name ?? "", tries: first ? tries : [one(tries, random)] }),
    ask: { [kind]: all.n },
    say: fill(say, all),
    hints: hints.map((h) => fill(h, all)),
    sets: sets < 4,
    why: { ask: fill(asked.ask, all), reasons },
  };
}
