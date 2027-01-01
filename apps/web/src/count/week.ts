import type { End, Visit } from "./visit";

/** What the page says about an end. What may have been too easy is only kept: first one has to see that the sign is right. */
export type Shown = "over" | "hard" | "peek" | "some";
export const shownAs = (end: End): Shown => (end === "easy" ? "some" : end);
const order: readonly Shown[] = ["over", "hard", "peek", "some"];

export interface Row {
  at: string;
  seconds: number;
  /** How many visits ended in each way, those that there are. */
  ends: { end: Shown; times: number }[];
}
/** The last seven days, place by place: where one played the longest stands first. */
export function weekOf(visits: readonly Visit[], today: number): { rows: Row[]; most?: string } {
  const week = visits.filter((v) => v.day > today - 7 && v.day <= today);
  const places = new Map<string, Visit[]>();
  for (const v of week) places.set(v.at, [...(places.get(v.at) ?? []), v]);
  const all = [...places].map(([at, its]) => ({
    at,
    seconds: its.reduce((sum, v) => sum + v.seconds, 0),
    days: new Set(its.map((v) => v.day)).size,
    ends: order
      .map((end) => ({ end, times: its.filter((v) => shownAs(v.end) === end).length }))
      .filter((e) => e.times),
  }));
  all.sort((a, b) => b.seconds - a.seconds);
  const days = Math.max(0, ...all.map((r) => r.days));
  // Where one came back to on another day says more than where one was the longest.
  const most = days > 1 ? all.find((r) => r.days === days)?.at : undefined;
  return { rows: all.map(({ days: _, ...row }) => row), most };
}
