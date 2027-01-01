import { BufferAttribute, BufferGeometry, Mesh, type ShaderMaterial, SphereGeometry, Vector3 } from "three";
import { type Air, bodyMatter } from "./matter";
import { type Frame, frame, GAP, type Way } from "./path";
import { swells, TILE } from "./wall";

/** Where one leaves the vessel: the point in the wall, how far along it is, and which way is out. */
export interface Exit {
  s: number;
  at: Vector3;
  out: Vector3;
  along: Vector3;
  side: Vector3;
  /** How wide the vessel is there. */
  r: number;
}
export function exitOf(way: Way): Exit {
  // Exactly where two painted cells meet.
  const near = (way.start + GAP.at) / TILE.long;
  const s = (Math.round(near - GAP.seam[1]) + GAP.seam[1]) * TILE.long - way.start;
  const f: Frame = way.frame(s, frame());
  const out = f.right.clone().multiplyScalar(Math.cos(GAP.angle)).addScaledVector(f.up, Math.sin(GAP.angle));
  const r = way.radius(s) * swells(way.start + s, GAP.angle, 1);
  const at = f.at.clone().addScaledVector(out, r);
  const side = new Vector3().crossVectors(out, f.ahead).normalize();
  return { s, at, out, along: f.ahead.clone(), side, r };
}

const DEEP = 6.6;
const WIDE = 7.4;
/** The room in the tissue behind the wall. */
export function denOf(way: Way, exit: Exit): BufferGeometry {
  const g = new SphereGeometry(1, 44, 30);
  const p = g.getAttribute("position") as BufferAttribute;
  const uv = g.getAttribute("uv") as BufferAttribute;
  const v = new Vector3();
  const c = exit.at.clone().addScaledVector(exit.out, DEEP);
  const f = frame();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const swell =
      1 + 0.07 * Math.sin(v.x * 5 + 1) * Math.sin(v.y * 4.3) + 0.06 * Math.sin(v.z * 6.1 + v.x * 3);
    v.multiplyScalar(WIDE * swell).add(c);
    // Nothing of it is inside the vessel: there it lies on the outside of its wall.
    const { far, s } = way.nearest(v, 0, way.long);
    const least = way.radius(s) * 1.07 + 0.22;
    if (far < least) {
      way.frame(s, f);
      v.sub(f.at);
      if (v.lengthSq() < 0.01) v.copy(exit.out);
      v.setLength(least).add(f.at);
    }
    p.setXYZ(i, v.x, v.y, v.z);
    uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 2);
  }
  g.computeVertexNormals();
  return g;
}

const ROUND = 40;
const THICK = 8;
/** The edges of the two cells that one goes between. They swell, and move aside. */
export class Lips {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  #open = -1;
  readonly #exit: Exit;
  constructor(exit: Exit, air: Air) {
    this.#exit = exit;
    const g = new BufferGeometry();
    const many = (ROUND + 1) * (THICK + 1);
    g.setAttribute("position", new BufferAttribute(new Float32Array(many * 3), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(many * 3), 3));
    const index: number[] = [];
    for (let i = 0; i < ROUND; i++)
      for (let j = 0; j < THICK; j++) {
        const a = i * (THICK + 1) + j;
        const b = a + THICK + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    g.setIndex(index);
    this.mesh = new Mesh(g, bodyMatter(air, { color: "#a5283c" }));
    this.mesh.frustumCulled = false;
    this.open(0);
  }
  open(k: number) {
    if (Math.abs(k - this.#open) < 0.002) return;
    this.#open = k;
    const { at, along, side, out, r } = this.#exit;
    const [a, b] = [0.6 + 0.5 * k, 0.05 + 0.85 * k];
    const p = this.mesh.geometry.getAttribute("position") as BufferAttribute;
    const n = this.mesh.geometry.getAttribute("normal") as BufferAttribute;
    const [mid, away, v, q, up] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    let i = 0;
    for (let j = 0; j <= ROUND; j++) {
      const t = (j / ROUND) * 2 * Math.PI;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      mid
        .copy(at)
        .addScaledVector(along, c * a)
        .addScaledVector(side, s * b);
      // The wall is round, and the edges lie on it all the way.
      const rise = Math.sqrt(Math.max(0.1, r * r - s * s * b * b));
      mid.addScaledVector(out, rise - r);
      up.copy(out)
        .multiplyScalar(rise)
        .addScaledVector(side, s * b)
        .normalize();
      away
        .set(0, 0, 0)
        .addScaledVector(along, c * b)
        .addScaledVector(side, s * a)
        .projectOnPlane(up)
        .normalize();
      // At the two ends they meet, and there is nothing of them.
      const fat =
        (0.05 + 0.15 * Math.min(1, k * 1.6)) *
        (0.35 + 0.65 * Math.abs(s)) *
        (1 + 0.16 * Math.sin(3 * t + 1) + 0.08 * Math.sin(7 * t));
      for (let m = 0; m <= THICK; m++) {
        const u = (m / THICK) * 2 * Math.PI;
        q.copy(away)
          .multiplyScalar(Math.cos(u))
          .addScaledVector(up, Math.sin(u) * 1.25);
        v.copy(mid)
          .addScaledVector(away, fat * 0.5)
          .addScaledVector(q, fat);
        p.setXYZ(i, v.x, v.y, v.z);
        q.normalize();
        n.setXYZ(i++, q.x, q.y, q.z);
      }
    }
    p.needsUpdate = true;
    n.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
