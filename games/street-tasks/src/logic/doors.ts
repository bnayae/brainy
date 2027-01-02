import { type Door, type DoorsTask, outlineOf } from "./doors-item";
import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import { shuffled } from "./ladder";

/** One goes through a door that is a shape, and what makes it that shape is counted and measured. */
export const LEVELS = 5;
/** How many sides it has, also when one of them is bent or missing. */
export const sidesOf = (door: Door) => outlineOf(door).corners.length;
/** Closed, and every side of it is straight. */
export const isPolygon = (door: Door) => {
  const { bent, open } = outlineOf(door);
  return bent === undefined && open === undefined;
};
/** All its angles together: as many triangles as one can cut it into from one corner. */
export const trianglesOf = (n: number) => n - 2;
export const sumOf = (n: number) => trianglesOf(n) * 180;
/** One angle, where all of them are alike. */
export const angleOf = (n: number) => sumOf(n) / n;
/** How many of them find room around one point, and what is left there. */
export const around = (n: number) => {
  const many = Math.floor(360 / angleOf(n));
  return { many, left: 360 - many * angleOf(n) };
};

export const isRight = (task: DoorsTask, door: Door): boolean => {
  switch (task.ask) {
    case "name":
    case "sides":
    case "angles":
      return isPolygon(door) && sidesOf(door) === task.n;
    case "not":
      return !isPolygon(door);
    case "floor":
      return around(sidesOf(door)).left === 0;
  }
};
export const rightOf = (task: DoorsTask) => task.doors.findIndex((d) => isRight(task, d));

/** Why it is so, what it is called, or how one reckons it. */
export type Reason = "sides" | "equal" | "point" | "bent" | "open" | "many" | `#${number}` | `=${string}`;
/** So many shapes one meets by their names, each of them another one, before one goes on to counting. */
const NAMES_FIRST = 3;
const rules: PickRules<DoorsTask, Door, Reason> = {
  levels: LEVELS,
  least: (level) => (level ? 1 : NAMES_FIRST),
  about: (task) => ("n" in task ? task.n : undefined),
  options: (task) => task.doors,
  right: isRight,
  reasons(task, random) {
    const mix = (right: Reason, ...others: Reason[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    const door = task.doors[rightOf(task)] as Door;
    const n = sidesOf(door);
    switch (task.ask) {
      case "name":
        return mix("sides", "equal", "point");
      case "sides":
        return mix(`#${n}`, `#${n === 8 ? 6 : n + 1}`, `#${n === 3 ? 5 : n - 1}`);
      case "not":
        return outlineOf(door).open === undefined ? mix("bent", "open", "many") : mix("open", "bent", "many");
      case "angles":
        // In one with four sides 4 × 90° comes to the same, so there it isn't offered.
        return mix(`=${trianglesOf(n)}×180°`, `=${n}×180°`, n === 4 ? "=3×180°" : `=${n}×90°`);
      case "floor": {
        const [angle, { many }] = [angleOf(n), around(n)];
        return mix(`=${many}×${angle}°`, `=${many + 1}×${angle}°`, `=${many - 1}×${angle}°`);
      }
    }
  },
  example: {
    kind: ({ ask }) => ask,
    answer: (task) => toldOf(task),
    tells: (task) => [toldOf(task)],
    size: ({ level, ...task }) => level * 10 + ("n" in task ? task.n : 0),
    steps: () => [false, true, true],
  },
};
/** What one finds out at the doors: how many sides it has, or what is wrong with the one that is no polygon. */
function toldOf(task: DoorsTask): string | number {
  const door = task.doors[rightOf(task)] as Door;
  return task.ask === "not" ? (outlineOf(door).open === undefined ? "bent" : "open") : sidesOf(door);
}
export type State = PickState<DoorsTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Doors extends Picks<DoorsTask, Door, Reason> {
  constructor(o: Options<DoorsTask>) {
    super(rules, o);
  }
}
