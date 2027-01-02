import { answer } from "./answer";
import type { Round } from "./round";

/** One step of another exercise of the same kind. The view says it in words and draws it. */
export type Step =
  | { say: "ask"; of: Record<string, number> }
  | { say: "first"; n: number }
  | { say: "then"; n: number }
  | { say: "all"; n: number };

/** Small ones, which are easy to see through. */
const SNOWS = [
  { holds: 1, top: 2 },
  { holds: 2, top: 2 },
];
const LANTERNS = [10, 9];
const LOADS = [14, 22];

/**
 * Help teaches how and never solves: another one of its kind, never with the answer of the exercise itself. Where nothing
 * is counted there is no example, and the points at the sides are what helps.
 */
export function example(round: Round): Step[] {
  const { asks } = round;
  const own = answer(round);
  if (asks.what === "heat")
    for (const { holds, top } of SNOWS)
      if (holds + top !== own)
        return [
          { say: "ask", of: { holds, top } },
          { say: "first", n: holds },
          { say: "then", n: top },
          { say: "all", n: holds + top },
        ];
  if (asks.what === "fill")
    for (const has of LANTERNS)
      if (12 - has !== own)
        return [
          { say: "ask", of: { has } },
          { say: "all", n: 12 - has },
        ];
  if (asks.what === "litres")
    for (const load of LOADS) {
      const litres = answer({ ...round, asks: { ...asks, load } });
      if (typeof litres === "number" && litres !== own)
        return [
          { say: "ask", of: { load } },
          { say: "first", n: asks.step },
          { say: "all", n: litres },
        ];
    }
  return [];
}
