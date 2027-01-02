import type { Vector3 } from "three";
import { place } from "../town/globe/ball";
import type { LonLat } from "../town/globe/earth";
import all from "./lines.json" with { type: "json" };

/** What goes along a way. */
export type By = "ship" | "train" | "car";

/** The points of a way from one place to another, in longitude and latitude. packages/world/model/journey/lines.py made them. */
export function lineOf(by: By, from: string, to: string): LonLat[] {
  const ways = all as Record<string, number[]>;
  const there = ways[`${by} ${from} ${to}`];
  const steps = there ?? ways[`${by} ${to} ${from}`];
  if (!steps) throw new Error(`No way for a ${by} from ${from} to ${to}`);
  const points: LonLat[] = [];
  let [x, y] = [0, 0];
  for (let i = 0; i < steps.length; i += 2) {
    x += steps[i] ?? 0;
    y += steps[i + 1] ?? 0;
    points.push([x / 100, y / 100]);
  }
  return there ? points : points.reverse();
}
/** The same as it lies on a ball of radius 1, and how far each point is from the first one, in radians. */
export function measured(points: readonly LonLat[]): { at: Vector3[]; far: number[]; long: number } {
  const at = points.map(place);
  const far = [0];
  for (let i = 1; i < at.length; i++)
    far.push((far[i - 1] ?? 0) + (at[i - 1] as Vector3).angleTo(at[i] as Vector3));
  return { at, far, long: far.at(-1) ?? 0 };
}
/** The point at `part` of it, from 0 to 1. */
export function along({ at, far, long }: ReturnType<typeof measured>, part: number): Vector3 {
  const to = Math.min(1, Math.max(0, part)) * long;
  const i = Math.max(
    1,
    far.findIndex((f) => f >= to),
  );
  const [a, b] = [far[i - 1] ?? 0, far[i] ?? 0];
  const from = at[i - 1] as Vector3;
  return from
    .clone()
    .lerp(at[i] ?? from, b > a ? (to - a) / (b - a) : 0)
    .normalize();
}
