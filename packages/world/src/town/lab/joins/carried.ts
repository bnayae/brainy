import * as T from "three";
import type { Goal } from "./goals";
import { type Drawn, V } from "./stage";

const turn = new T.Quaternion();
const SIZE = 0.34;
const HIGH = 2.85;
/** What somebody built and keeps hangs over them: where the one with this number is, of so many. */
export function over(her: T.Vector3, yaw: number, i: number, many: number, time: number): T.Vector3 {
  const aside = (i - (many - 1) / 2) * 1.05;
  return V(
    her.x + Math.cos(yaw) * aside,
    HIGH + 0.05 * Math.sin(time * 1.8 + i * 2),
    her.z - Math.sin(yaw) * aside,
  );
}
/** One of them, with its name above it. `named`: how much of the name. */
export function carried(
  { list, tags }: Drawn,
  shape: Goal["id"],
  at: T.Vector3,
  yaw: number,
  show: number,
  named: number,
) {
  if (show <= 0.01) return;
  list.push({
    shape,
    at,
    turn: turn.clone().setFromAxisAngle(V(0, 1, 0), yaw),
    size: SIZE,
    show,
    blur: 0,
    deep: 0,
    light: 1.15,
  });
  if (named > 0.01) tags.push({ name: shape, at, far: 0, show: show * named, over: 0.62 });
}
