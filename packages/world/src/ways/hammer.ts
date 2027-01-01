import * as T from "three";
import type { Kit, Look } from "./kit";

/** Where it is held is its middle. From there to the middle of the head, and from that to the face that strikes. */
export const LONG = 0.235;
export const FACE = 0.118;

/** Rings of eight points from face to face, flat between them. */
function eight(rings: readonly (readonly [wide: number, z: number])[]) {
  const at: number[] = [];
  const put = (...p: T.Vector3[]) => {
    for (const q of p) at.push(q.x, q.y, q.z);
  };
  const all = rings.map(([r, z]) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      return new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
    }),
  );
  const p = (k: number, i: number) => all[k]?.[i % 8] as T.Vector3;
  for (let k = 0; k + 1 < all.length; k++)
    for (let i = 0; i < 8; i++) {
      put(p(k, i), p(k, i + 1), p(k + 1, i + 1));
      put(p(k, i), p(k + 1, i + 1), p(k + 1, i));
    }
  const last = all.length - 1;
  for (let i = 1; i < 7; i++) {
    put(p(0, 0), p(0, i + 1), p(0, i));
    put(p(last, 0), p(last, i), p(last, i + 1));
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * A heavy hammer with a short handle, of our own: a head of steel with eight sides, two bands of bronze, and a handle
 * wrapped in leather. The handle is along y, and it strikes along z. `lights`: how much it shines by itself.
 */
export function hammer(kit: Kit, lights: T.IUniform<number>): T.Mesh {
  const shine = { glow: "#ffb45a", glows: lights };
  const steel: Look = { tint: "#6b7484", metal: 1, ...shine };
  const bronze: Look = { tint: "#a8703a", metal: 0.95, ...shine };
  const hide: Look = { tint: "#5a3626", ...shine };
  const it = kit.solid();
  const [thin, thick] = [0.056, 0.068];
  it.add(
    eight([
      [thin, -FACE],
      [thick, -FACE + 0.013],
      [thick, -0.062],
      [0.057, -0.046],
      [0.057, 0.046],
      [thick, 0.062],
      [thick, FACE - 0.013],
      [thin, FACE],
    ]),
    steel,
    [0, LONG, 0],
    0.005,
  );
  for (const z of [-0.054, 0.054])
    it.add(
      eight([
        [0.064, -0.009],
        [0.071, -0.005],
        [0.071, 0.005],
        [0.064, 0.009],
      ]),
      bronze,
      [0, LONG, z],
      0.003,
    );
  it.add(new T.CylinderGeometry(0.0155, 0.0175, 0.3, 12), hide, [0, 0.045, 0], 0.004);
  for (let i = 0; i < 9; i++)
    it.add(
      new T.TorusGeometry(0.0172, 0.0032, 5, 12),
      hide,
      [0, -0.075 + i * 0.019, 0, Math.PI / 2 + 0.16],
      0,
    );
  it.add(new T.CylinderGeometry(0.024, 0.021, 0.026, 8), bronze, [0, 0.165, 0], 0.004);
  it.add(new T.CylinderGeometry(0.02, 0.026, 0.03, 8), bronze, [0, -0.108, 0], 0.004);
  const mesh = it.build();
  mesh.name = "hammer";
  return mesh;
}
