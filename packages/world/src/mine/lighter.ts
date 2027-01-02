import { BufferGeometry } from "three";
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";

/** Whatever has fewer triangles than this is small enough as it is. */
const FEW = 400;
/**
 * The same shape with only a `share` of its triangles, for somebody who is seen from across a chamber. The points
 * themselves, and what they know of the picture and the bones, are shared and not copied: only which of them make a triangle
 * is another. What bends the least goes first, and the edges of the picture stay where they are.
 */
export async function lighter(g: BufferGeometry, share: number): Promise<BufferGeometry> {
  const index = g.getIndex();
  const p = g.getAttribute("position");
  if (!index || index.count < FEW * 3) return g;
  await MeshoptSimplifier.ready;
  const at = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) at.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
  const uv = g.getAttribute("uv");
  const n = g.getAttribute("normal");
  const more = new Float32Array(p.count * 5);
  for (let i = 0; i < p.count; i++) {
    if (n) more.set([n.getX(i), n.getY(i), n.getZ(i)], i * 5);
    if (uv) more.set([uv.getX(i), uv.getY(i)], i * 5 + 3);
  }
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(index.array),
    at,
    3,
    more,
    5,
    [0.25, 0.25, 0.25, 0.6, 0.6],
    null,
    Math.floor((index.count * share) / 3) * 3,
    0.06,
  );
  const light = new BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) light.setAttribute(name, a);
  light.morphAttributes = g.morphAttributes;
  light.morphTargetsRelative = g.morphTargetsRelative;
  light.setIndex(Array.from(kept));
  return light;
}
