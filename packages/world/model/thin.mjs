// The same shape with fewer triangles, for a place where one never comes close to it. It uses the points that are there.
import { MeshoptSimplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";

/** Below this a part is light enough as it is. */
const HEAVY = 4000;
/** How far a surface may move, next to the size of the part. From forty metres that is one or two dots on a phone. */
const OFF = 0.005;
await MeshoptSimplifier.ready;
export function thin(points, index) {
  if (index.length / 3 < HEAVY) return null;
  const [less] = MeshoptSimplifier.simplify(
    Uint32Array.from(index),
    Float32Array.from(points),
    3,
    300,
    OFF,
    [],
  );
  return less.length < index.length * 0.7 ? less : null;
}
