import { BufferGeometry } from "three";

/**
 * The same shape with fewer triangles, for somebody who is only seen from afar: points that are closer than `cell` metres,
 * and look to the same side with the same part of the picture, become one. The points themselves are shared, not copied.
 */
export function thinner(g: BufferGeometry, cell: number) {
  const index = g.getIndex();
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  const uv = g.getAttribute("uv");
  if (!index || index.count < 3000) return g;
  g.computeBoundingBox();
  const box = g.boundingBox;
  // Some are written in other units, so the cell is a share of somebody who is 1.7 m tall, and never more than a part is wide.
  const tall = box ? Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) : 1.7;
  const size = Math.min(cell, tall / 20);
  const first = new Map<string, number>();
  const is = new Uint32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const key = [
      Math.round(p.getX(i) / size),
      Math.round(p.getY(i) / size),
      Math.round(p.getZ(i) / size),
      n ? Math.round(n.getX(i)) * 9 + Math.round(n.getY(i)) * 3 + Math.round(n.getZ(i)) : 0,
      uv ? Math.round(uv.getX(i) * 12) * 99 + Math.round(uv.getY(i) * 12) : 0,
    ].join();
    const at = first.get(key);
    if (at === undefined) first.set(key, i);
    is[i] = at ?? i;
  }
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => is[index.getX(i + k)] as number) as [number, number, number];
    if (a !== b && b !== c && a !== c) kept.push(a, b, c);
  }
  const thin = new BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) thin.setAttribute(name, a);
  thin.morphAttributes = g.morphAttributes;
  thin.morphTargetsRelative = g.morphTargetsRelative;
  thin.setIndex(kept);
  return thin;
}
