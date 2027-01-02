import {
  Flow,
  type Kept,
  keptOf as kept,
  type Options,
  type Rules,
  type State as StateOf,
} from "./fractions/flow";
import { shuffled } from "./ladder";
import type { Spot, TroveTask } from "./trove-item";

/** Something is hidden in the snow. One reads a map, goes there by the compass, and digs. */
export const LEVELS = 5;
export type Side = "north" | "south" | "east" | "west";
const BACK: Readonly<Record<Side, Side>> = { north: "south", south: "north", east: "west", west: "east" };
export const backOf = (side: Side) => BACK[side];
/** So many steps to a side. */
export interface Leg {
  side: Side;
  many: number;
}
/** How one goes from one place to another: first to the north or the south, then to a side. */
export function legs([a, b]: Spot, [p, q]: Spot): Leg[] {
  const all: Leg[] = [];
  if (q !== b) all.push({ side: q < b ? "north" : "south", many: Math.abs(q - b) });
  if (p !== a) all.push({ side: p > a ? "east" : "west", many: Math.abs(p - a) });
  return all;
}
export const same = (a: Spot | null | undefined, b: Spot | null | undefined) =>
  !!a && !!b && a[0] === b[0] && a[1] === b[1];
/** The way that is told, from what stands there to what is hidden. */
export const wayOf = (task: TroveTask) => legs(task.stands[task.from], task.hidden);
/** To which side something lies, when one stands where it is hidden. */
export const sideOf = (task: TroveTask, thing: TroveTask["from"]): Side =>
  legs(task.hidden, task.stands[thing])[0]?.side ?? "north";
/** How long the way is on the map, in centimetres, and how many steps each of them is. */
export const scaleOf = (task: TroveTask) => (task.ask === "scale" ? task.scale : 1);
export const onMap = (task: TroveTask) => (wayOf(task)[0]?.many ?? 0) / scaleOf(task);

export interface Did {
  /** Where somebody dug and nothing was there, and where they dug last. */
  dug: readonly Spot[];
  at: Spot | null;
}
/** A side, a way, a sum, or why a map was hard to read. */
export type Reason = Side | readonly Leg[] | "turned" | "old" | "large" | `=${string}`;
const SIDES: readonly Side[] = ["north", "east", "south", "west"];
const rules: Rules<TroveTask, Did, Spot, Reason> = {
  levels: LEVELS,
  fresh: () => ({ dug: [], at: null }),
  check: (task, { at }) => (same(at, task.hidden) ? null : (at ?? [0, 0])),
  reasons(task, random) {
    const mix = (right: Reason, ...others: Reason[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    const sides = (right: Side) => {
      const other = SIDES.filter((s) => s !== right && s !== BACK[right]);
      return mix(right, BACK[right], other[Math.floor(random() * other.length)] ?? "east");
    };
    const way = wayOf(task);
    switch (task.ask) {
      case "map":
        return sides(way[0]?.side ?? "north");
      // Where it is from there, and not where that is from here.
      case "seen":
        return sides(way[0]?.side ?? "north");
      case "turned":
        return mix("turned", "old", "large");
      case "steps": {
        const turn = (i: number) => way.map((l, k): Leg => ({ ...l, side: k === i ? l.side : BACK[l.side] }));
        return mix(turn(-1), way, turn(1));
      }
      case "scale": {
        const [cm, k] = [onMap(task), task.scale];
        // Only one of them comes out: 2 and 2 is as much as twice 2.
        return mix(`=${cm}×${k}`, cm + k === cm * k ? `=${cm}+${k + 1}` : `=${cm}+${k}`, `=${cm * k}×${k}`);
      }
    }
  },
  example: {
    kind: ({ ask }) => ask,
    answer: ({ hidden }) => hidden.join(),
    tells: ({ hidden }) => [hidden.join()],
    size: (task) => wayOf(task).reduce((all, { many }) => all + many, 0),
    steps: ({ hidden }) => {
      const nothing = { did: { dug: [], at: null } };
      return [nothing, nothing, { did: { dug: [], at: hidden }, phase: "done" }];
    },
  },
};
export type State = StateOf<TroveTask, Did, Spot, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Trove extends Flow<TroveTask, Did, Spot, Reason> {
  constructor(o: Options<TroveTask>) {
    super(rules, o);
  }
  /** One can dig there: nobody did, and nothing stands there. */
  can(at: Spot | null): at is Spot {
    const { task, did } = this.state;
    return (
      this.open &&
      !!at &&
      !did.dug.some((d) => same(d, at)) &&
      !Object.values(task.stands).some((s) => same(s, at))
    );
  }
  dig(at: Spot | null) {
    if (!this.can(at)) return;
    const { dug } = this.state.did;
    this.change({ at, dug: same(at, this.state.task.hidden) ? dug : [...dug, at] });
    this.send();
  }
}
