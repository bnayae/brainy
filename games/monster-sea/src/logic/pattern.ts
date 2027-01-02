import type { Feed } from "./round";

/**
 * A head on its way down takes a fish that is a little early, and one on its way up hardly ever does: otherwise whoever
 * only waits until it is down would be right too, and nobody would look for the next one. In seconds.
 */
const EARLY = 0.25;
const LATE = 0.05;

type Order = Pick<Feed, "order" | "beat">;
/** Which head is down at a time, in seconds from the beginning. */
export function downAt({ order, beat }: Order, t: number): number {
  const i = Math.floor(Math.max(0, t) / beat) % order.length;
  return order[i] as number;
}
/** Whether a fish that lands at a time finds this head there. */
export const catches = (o: Order, head: number, t: number) =>
  downAt(o, t + EARLY) === head || downAt(o, t - LATE) === head;
/** Who comes down after the one that is down now. */
export const nextAfter = (o: Order, t: number) => downAt(o, t + o.beat);
