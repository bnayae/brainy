import * as T from "three";

/** The layer of words and drawings that lie on the ground. Only whoever looks sees it: no water shows what lies flat. The
 * layer before it is of whoever crosses from street to street (town.ts). */
export const ON_GROUND = 2;
/** And the thin ink line around things: wet stones blur it away, so it isn't drawn a second time for them. */
export const unmirrored = <O extends T.Object3D>(o: O): O => {
  o.layers.set(ON_GROUND);
  return o;
};

/** A thing, from its lowest corner to its highest one. */
export type Box = Pick<T.Box3, "min" | "max">;
/**
 * Some water: its corners, and its waves. Water ripples, so it also shows a little of what stands right beside its picture:
 * that is how much, to the sides and up, as a part of how far it is.
 */
export interface Wet {
  corners: readonly { x: number; z: number }[];
  wave: { side: number; up: number };
}
/** Whoever looks: where, and which way along the ground (`to` is one metre long). */
export interface Eye {
  at: { x: number; y: number; z: number };
  to: { x: number; z: number };
}
/** What is lower than this lies on the ground, and nothing that lies there is seen in water from above. In metres. */
const FLAT = 0.12;
/** Water that is so thin a line for whoever looks shows nothing but the colours of the houses. As a part of a circle. */
const THIN = 0.014;
/** Whatever is nearer than this to the eye, or behind it, has no side of its own. */
const NEAR = 0.5;

/**
 * Whether this water can show this thing to whoever stands here. The light goes from the eye to the water and only then
 * on to the thing, so the thing is farther than the water, in the same direction, and no higher than such a light gets.
 * The picture in all the water of a street is the one that the height of the ground would show (water.ts). When it isn't
 * sure the answer is yes.
 */
export function reflected({ corners, wave }: Wet, thing: Box, { at, to }: Eye): boolean {
  if (thing.max.y < FLAT) return false;
  const seen = ({ x, z }: { x: number; z: number }) => {
    const [dx, dz] = [x - at.x, z - at.z];
    return { far: dx * to.x + dz * to.z, side: dz * to.x - dx * to.z };
  };
  const { min, max } = thing;
  const all = [min.x, max.x].flatMap((x) => [min.z, max.z].map((z) => seen({ x, z })));
  const until = Math.max(...all.map((p) => p.far));
  if (until < NEAR) return false;
  if (at.y <= 0) return true;
  const ahead = before(corners.map(seen), NEAR);
  if (!ahead.length) return false;
  const near = Math.min(...ahead.map((p) => p.far));
  if (Math.atan(at.y / near) - Math.atan(at.y / Math.max(...ahead.map((p) => p.far))) < THIN) return false;
  // Where the nearest water would be if a wave brought it nearer.
  const edge = at.y / Math.tan(Math.min(1.5, Math.atan(at.y / near) + wave.up));
  if (min.y > at.y * (until / edge - 1)) return false;
  if (all.some((p) => p.far < NEAR)) return true;
  // Water that is farther than the thing doesn't show it, unless a wave does.
  const last = at.y / Math.tan(Math.max(1e-3, Math.atan(at.y / until) - wave.up));
  const ways = before(
    ahead.map((p) => ({ ...p, far: -p.far })),
    -last,
  ).map((p) => p.side / -p.far);
  if (!ways.length) return false;
  const [left, right] = [Math.min(...ways) - wave.side, Math.max(...ways) + wave.side];
  return !(all.every((p) => p.side < left * p.far) || all.every((p) => p.side > right * p.far));
}
interface Seen {
  far: number;
  side: number;
}
/** What is left of these corners from here on, with new corners where it is cut. */
function before(all: readonly Seen[], from: number): Seen[] {
  const [stay, go] = [all.filter((p) => p.far >= from), all.filter((p) => p.far < from)];
  const cut = stay.flatMap((a) =>
    go.map((b) => ({ far: from, side: a.side + ((b.side - a.side) * (from - a.far)) / (b.far - a.far) })),
  );
  return [...stay, ...cut];
}

const many = new WeakMap<T.InstancedMesh, string>();
const around = new T.Box3();
/** Around a thing as it stands in the street now. Null for what doesn't say how big it is. */
export function boxOf(o: T.Mesh, into = around): T.Box3 | null {
  if (o instanceof T.InstancedMesh) {
    const now = `${o.instanceMatrix.version} ${o.count} ${o.geometry.id}`;
    if (many.get(o) !== now) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      o.computeBoundingBox();
      many.set(o, now);
    }
    return o.boundingBox && into.copy(o.boundingBox).applyMatrix4(o.matrixWorld);
  }
  // Its shape changes, or its program moves it.
  if (!o.frustumCulled) return null;
  if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
  return o.geometry.boundingBox && into.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
}

const waters = new WeakMap<object, T.Vector3[]>();
/** The corners of the water that is drawn: its shape may hold more than that. */
export function cornersOf(o: T.Mesh): T.Vector3[] {
  const index = o.geometry.getIndex();
  const at = o.geometry.getAttribute("position");
  let all = waters.get(index ?? at);
  if (!all) {
    const drawn = new Set(Array.from({ length: index?.count ?? at.count }, (_, i) => index?.getX(i) ?? i));
    all = [...drawn].map((i) => new T.Vector3().fromBufferAttribute(at, i));
    waters.set(index ?? at, all);
  }
  return all.map((p) => p.clone().applyMatrix4(o.matrixWorld));
}
