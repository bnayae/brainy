import { Vector3 } from "three";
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
const RAD = Math.PI / 180;
/** The points of a drawn way are so far apart, and its corners are rounded over so much, in radians. */
const STEP = 0.5 * RAD;
const ROUND = 0.9 * RAD;
/** The way with points at equal steps. */
function even(at: readonly Vector3[]): Vector3[] {
  const all: Vector3[] = [];
  let over = 0;
  for (let i = 1; i < at.length; i++) {
    const [a, b] = [at[i - 1], at[i]] as [Vector3, Vector3];
    const long = a.angleTo(b);
    let on = over;
    for (; on < long; on += STEP)
      all.push(
        a
          .clone()
          .lerp(b, on / long)
          .normalize(),
      );
    over = on - long;
  }
  const end = at.at(-1) as Vector3;
  if (all.length > 1 && over > STEP / 2) all.pop();
  return [...all, end.clone()];
}
/**
 * The same as it lies on a ball of radius 1, and how far each point is from the first one, in radians. It bends softly, because
 * on a sharp screen every corner shows. Both its ends stay where they are.
 */
export function measured(points: readonly LonLat[]): { at: Vector3[]; far: number[]; long: number } {
  const on = even(points.map(place));
  const last = on.length - 1;
  const most = Math.ceil((2.5 * ROUND) / STEP);
  const at = on.map((p, i) => {
    // Near an end less is rounded, so that the end itself doesn't move.
    const reach = Math.min(most, i, last - i);
    const sum = new Vector3();
    for (let k = -reach; k <= reach; k++)
      sum.addScaledVector(on[i + k] ?? p, Math.exp(-0.5 * ((k * STEP) / ROUND) ** 2));
    return sum.normalize();
  });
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
