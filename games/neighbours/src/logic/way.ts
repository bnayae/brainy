import { mixed, Stop, type StopState } from "./stop";

/**
 * From where one looks for the next country, and which one it is. Its others lie beside it too (packages/world: the borders
 * of the globe): they touch it on another side, or only the sea lies between them. `clues`: what tells it, the first one
 * the first time.
 */
export const ways = {
  MX: { next: "US", near: ["US", "GT", "BZ"], clues: ["butterflies", "river", "north"] },
  US: { next: "CA", near: ["CA", "MX", "CU"], clues: ["falls", "line", "coast"] },
} as const;
export type From = keyof typeof ways;
export type Neighbour = (typeof ways)[From]["near"][number];
export type Clue = (typeof ways)[From]["clues"][number];
/** `border`: which side each neighbour is on. `story`: more about the clue. */
export type WayPoint = "border" | "story";
export interface WayTask {
  from: From;
  clue: Clue;
  offers: readonly Neighbour[];
}
export type WayState = StopState<WayTask, Neighbour, WayPoint>;
/** So long one looks at the line between the two. */
export const LINE = 2.2;

const wayTask = (from: From, clue: Clue, random: () => number): WayTask => ({
  from,
  clue,
  offers: mixed<Neighbour>(ways[from].near, random),
});
/** Before the globe: which of the neighbours is the next country on the way? */
export class Way extends Stop<WayTask, Neighbour, WayPoint> {
  protected readonly rounds = 1;
  constructor(from: From, random: () => number, first = false, kept?: unknown) {
    const was = (kept as { clue?: Clue } | null | undefined)?.clue;
    const clues: readonly Clue[] = ways[from].clues;
    const clue = was && clues.includes(was) ? was : first ? clues[0] : mixed(clues, random)[0];
    super(wayTask(from, clue as Clue, random));
  }
  get keeps() {
    return { clue: this.state.task.clue };
  }
  protected get offers() {
    return this.state.task.offers;
  }
  protected get is(): Neighbour {
    return ways[this.state.task.from].next;
  }
  protected get takes() {
    return LINE;
  }
  protected get sides(): readonly WayPoint[] {
    return ["border", "story"];
  }
}
