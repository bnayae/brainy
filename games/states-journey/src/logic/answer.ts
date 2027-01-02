import { FULL } from "./heat";
import { carries } from "./lake";
import { comesOut, crosses } from "./pool";
import type { Round } from "./round";
import { cloudOf, needs } from "./ship";
import { atWall, least, melt } from "./snow";

/** What one chose in a circle, or the number that was turned to. */
export type Answer = string | number;

/** The answer, out of the physics alone. Nothing of it is shown to whoever plays. */
export function answer({ asks }: Round): Answer | null {
  switch (asks.what) {
    case "way":
      return asks.ways.find((w) => carries(w.ice, w.marks))?.act ?? null;
    case "fill":
      return FULL - asks.has;
    case "sees":
      return atWall(melt(asks, asks.heat).runs, asks.top);
    case "heat": {
      const heat = least(asks, asks.top);
      return heat !== null && asks.has - heat >= asks.keep ? heat : null;
    }
    case "gait":
      return asks.gaits.find((g) => crosses(Array(6).fill(g.rests)).over)?.act ?? null;
    case "pull":
      return comesOut("slow") ? "slow" : "fast";
    case "litres":
      return needs(asks.load, asks.step);
    case "cloud":
      return cloudOf;
    case "why":
      return asks.because;
  }
}
/** What the ring can be turned to. */
export function range({ asks }: Round): { from: number; to: number; step: number } | null {
  if (asks.what === "fill") return { from: 0, to: FULL, step: 1 };
  if (asks.what === "heat") return { from: 0, to: asks.has, step: 1 };
  if (asks.what === "litres") return { from: 0, to: asks.most, step: asks.step };
  return null;
}
/** What came out of it: right, or which of the things that are told. */
export function came(round: Round, given: Answer): "right" | string {
  const right = answer(round);
  if (given === right) return "right";
  return typeof given === "number" && typeof right === "number"
    ? given < right
      ? "low"
      : "high"
    : String(given);
}
