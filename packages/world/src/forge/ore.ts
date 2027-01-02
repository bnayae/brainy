import { IcosahedronGeometry, Vector3 } from "three";
import type { Part } from "../town/data";

/** Where the painting of the shop is a plain grey, neither warm nor cold. */
const PALE = { at: [0.7056, 0.6475], wide: 0.009, high: 0.012 } as const;

/** A stone in which there is zinc. Nobody had a bar of it yet, so this is what lies on the bench. It is as big as a bar. */
export function ore(like: Part): Part {
  const g = new IcosahedronGeometry(1, 1);
  const at = g.getAttribute("position");
  const points: Vector3[] = [];
  for (let i = 0; i < at.count; i++) {
    const p = new Vector3().fromBufferAttribute(at, i);
    // The same corner gets the same push in each of its triangles.
    const push = 0.93 + 0.1 * Math.sin(p.x * 7.1 + p.y * 3.3 + 1) * Math.cos(p.z * 5.7 - p.y * 4.1);
    points.push(new Vector3(p.x * 0.175, Math.max(0, p.y * 0.115 + 0.075), p.z * 0.125).multiplyScalar(push));
  }
  g.dispose();
  const n = points.length;
  const part = { ...like, name: "ore-zinc", xyz: new Float32Array(n * 3), uv: new Float32Array(n * 2) };
  const shade = new Uint8Array(n);
  const [e, f] = [new Vector3(), new Vector3()];
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = [points[i], points[i + 1], points[i + 2]] as [Vector3, Vector3, Vector3];
    const face = e.subVectors(b, a).cross(f.subVectors(c, a)).normalize();
    const light = Math.round(138 + 78 * face.y + 50 * face.z + 32 * Math.sin(i * 1.7));
    for (const [k, p] of [a, b, c].entries()) {
      part.xyz.set([p.x, p.y, p.z], (i + k) * 3);
      part.uv.set([PALE.at[0] + p.x * 5 * PALE.wide, PALE.at[1] + p.z * 6 * PALE.high], (i + k) * 2);
      shade[i + k] = Math.min(250, Math.max(60, light));
    }
  }
  return { ...part, shade, index: new Uint32Array(Array.from({ length: n }, (_, i) => i)) } as Part;
}
