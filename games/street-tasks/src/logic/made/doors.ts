import { DOORS, type Door, type DoorsTask, outlineOf } from "../doors-item";
import { shuffled } from "../ladder";
import { called } from "./kit";

const all = Object.keys(DOORS) as Door[];
const sides = (door: Door) => outlineOf(door).corners.length;
const closed = (door: Door) => outlineOf(door).bent === undefined && outlineOf(door).open === undefined;
const isEven = (door: Door) => door.startsWith("even");
/** What has a name that one learns here, and a shape that one sees at once. */
const named = all.filter((d) => closed(d) && sides(d) !== 7 && d !== "boot");
const uneven = all.filter((d) => closed(d) && !isEven(d));
/** One cuts them into triangles from one corner, so no corner goes in. */
const whole = uneven.filter((d) => !["boot", "crown", "flag"].includes(d));
const torn = all.filter((d) => !closed(d));

/** Every two of them, each pair once. */
const pairs = (from: readonly Door[]) =>
  from.flatMap((a, i) => from.slice(i + 1).map((b) => [a, b] as const));
/**
 * Three doors, and one of them is asked for: by its name, by its sides, because it is no polygon, by its angles, and then
 * because it closes a floor. Beside it stand those that one may take it for.
 */
export function gates(random: () => number): DoorsTask[] {
  const made: DoorsTask[] = [];
  const add = (
    level: number,
    task: { ask: DoorsTask["ask"]; n?: number },
    right: Door,
    others: readonly Door[],
  ) => {
    const doors = shuffled([right, ...others], random) as [Door, Door, Door];
    const id = called(task.ask, [level, ...doors], right);
    made.push({ id, level, doors, ...task } as DoorsTask);
  };
  for (const right of named) {
    const n = sides(right);
    for (const two of pairs(named.filter((d) => sides(d) !== n))) add(0, { ask: "name", n }, right, two);
    // The same number of sides, and still not that shape.
    for (const other of torn.filter((d) => sides(d) === n))
      for (const third of uneven.filter((d) => sides(d) !== n))
        add(2, { ask: "name", n }, right, [other, third]);
  }
  for (const [level, ask, from] of [
    [1, "sides", uneven],
    [3, "angles", whole],
  ] as const)
    for (const right of from) {
      const n = sides(right);
      const near = from.filter((d) => sides(d) !== n && Math.abs(sides(d) - n) < 3);
      for (const two of pairs(near)) if (sides(two[0]) !== sides(two[1])) add(level, { ask, n }, right, two);
    }
  for (const right of torn)
    for (const two of pairs(uneven)) if (sides(two[0]) !== sides(two[1])) add(2, { ask: "not" }, right, two);
  // Only three of them can be right here, so the answer isn't in the name: whoever had two would know the third.
  for (const right of ["even3", "even4", "even6"] as const)
    for (const two of [
      ["even5", "even8"],
      ["even8", "even5"],
    ] as const)
      for (const place of [0, 1, 2]) {
        const doors = [...two.slice(0, place), right, ...two.slice(place)] as [Door, Door, Door];
        made.push({ id: called("floor", doors), level: 4, ask: "floor", doors });
      }
  return made;
}
