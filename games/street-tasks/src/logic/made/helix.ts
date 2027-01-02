import { fitOf, HALVES, type Half, type HelixTask, helixTask, KINDS, sideOf } from "../helix-item";
import { called, range } from "./kit";

/** Every strand of so many halves. */
const strands = (long: number): string[] =>
  range(1, long).reduce<string[]>((all) => all.flatMap((s) => KINDS.map((k) => s + k)), [""]);
/** It has something to look at: at least three of the four kinds, and never the same one twice in a row. */
const varied = (strand: string) => new Set(strand).size > 2 && !/(.)\1/.test(strand);

/**
 * Ladders for all the levels. At first two steps are missing, then three, then all of them. Then one step has changed:
 * another half that is as long, which the colour tells at once, and then one where the pair only turned round.
 */
export function ladders(): HelixTask[] {
  const all: HelixTask[] = [];
  const add = (task: HelixTask) => void (helixTask.safeParse(task).success && all.push(task));
  for (const strand of strands(4).filter(varied)) {
    // What goes in isn't the same half twice.
    if (new Set(strand.slice(-2)).size === 2)
      add({ id: called("fill", [strand, 2]), level: 0, ask: "fill", strand, open: 2 });
    for (const i of range(0, 3)) {
      const half = sideOf(strand)[i] as Half;
      for (const to of [fitOf(half), KINDS.find((k) => k !== half && HALVES[k].long === HALVES[half].long)]) {
        const now = strand.slice(0, i) + to + strand.slice(i + 1);
        const level = to === fitOf(half) ? 4 : 3;
        add({ id: called("changed", [strand, now], i + 1), level, ask: "changed", strand, now });
      }
    }
  }
  for (const strand of strands(5).filter(varied))
    for (const [level, open] of [
      [1, 3],
      [2, 5],
    ] as const)
      add({ id: called("fill", [strand, open]), level, ask: "fill", strand, open });
  return all;
}
