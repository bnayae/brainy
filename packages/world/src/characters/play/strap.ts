import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  type Color,
  type Mesh,
  type Object3D,
  Ray,
  type SkinnedMesh,
  Vector3,
} from "three";
import type { Lacquer } from "../../instruments/paint";
import type { Body } from "../body";

/** A place on the clothes: three points of a mesh and how near it is to each, and how far it lies above them. */
interface Pin {
  mesh: SkinnedMesh;
  corners: [number, number, number];
  weights: Vector3;
  /** 1 when the triangle looks out of the body, and -1 when it looks in. */
  out: number;
}
const STEPS = 40;
const WIDE = 0.021;
const ABOVE = 0.007;

/**
 * A strap that lies on the clothes: from one end of an instrument over the left shoulder, across the back and to the
 * other end. It is pinned to the cloth itself, so it follows every move.
 */
export class Strap {
  readonly mesh: Object3D;
  #geometry = new BufferGeometry();
  #pins: Pin[] = [];
  #ends: [Vector3, Vector3];
  #on: Object3D;

  constructor(body: Body, on: Object3D, ends: [Vector3, Vector3], lacquer: Lacquer, color: Color) {
    this.#on = on;
    this.#ends = ends;
    body.group.updateMatrixWorld(true);
    const chest = body.at("Spine2");
    const shoulder = body.at("LeftArm");
    const neck = body.at("Neck");
    const x = neck.x + (shoulder.x - neck.x) * 0.62;
    // Rays from the outside towards the middle of the body: up the front, over the shoulder, and down the back.
    const top = shoulder.y + 0.2;
    const [f, b] = [0.6, -0.6];
    const rays: [Vector3, Vector3][] = [
      [new Vector3(x * 1.12, chest.y + 0.015, f), new Vector3(0, 0, -1)],
      [new Vector3(x * 1.05, shoulder.y - 0.055, f), new Vector3(0, 0, -1)],
      [new Vector3(x, shoulder.y - 0.005, f), new Vector3(0, 0, -1)],
      [new Vector3(x, top, 0.035), new Vector3(0, -1, 0)],
      [new Vector3(x, top, -0.02), new Vector3(0, -1, 0)],
      [new Vector3(x * 0.92, shoulder.y - 0.03, b), new Vector3(0, 0, 1)],
      [new Vector3(x * 0.55, chest.y + 0.03, b), new Vector3(0, 0, 1)],
      [new Vector3(0, chest.y - 0.05, b), new Vector3(0, 0, 1)],
      [new Vector3(-x * 0.75, chest.y - 0.12, b), new Vector3(0, 0, 1)],
      [new Vector3(-0.6, chest.y - 0.18, -0.03), new Vector3(1, 0, 0)],
    ];
    const cloth: SkinnedMesh[] = [];
    body.group.traverse((o) => {
      if (/^(cloth|toon)\d*$/.test(o.name)) cloth.push(o as SkinnedMesh);
    });
    for (const [from, way] of rays) {
      const pin = land(cloth, new Ray(from, way));
      if (pin) this.#pins.push(pin);
    }
    const n = (STEPS + 1) * 4;
    const g = this.#geometry;
    g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("way", new BufferAttribute(new Float32Array(n * 3), 3));
    const paint = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) paint.set([color.r, color.g, color.b, 0], i * 4);
    g.setAttribute("paint", new BufferAttribute(paint, 4));
    const index: number[] = [];
    for (let i = 0; i < STEPS; i++)
      for (let k = 0; k < 4; k++) {
        const [a, c] = [i * 4 + k, i * 4 + ((k + 1) % 4)];
        index.push(a, a + 4, c, c, a + 4, c + 4);
      }
    g.setIndex(index);
    this.mesh = lacquer.mesh(g, { shadow: false });
    for (const m of this.mesh.children) (m as Mesh).frustumCulled = false;
  }

  /** After the body and the instrument have moved. The mesh stands in the world. */
  step() {
    const points: Vector3[] = [this.#on.localToWorld(this.#ends[1].clone())];
    const outs: Vector3[] = [new Vector3(0, 0, -1).transformDirection(this.#on.matrixWorld)];
    for (const p of this.#pins) {
      const [a, b, c] = p.corners.map((i, k) =>
        p.mesh.localToWorld(p.mesh.getVertexPosition(i, corner[k] as Vector3)),
      );
      const at = new Vector3()
        .addScaledVector(a as Vector3, p.weights.x)
        .addScaledVector(b as Vector3, p.weights.y)
        .addScaledVector(c as Vector3, p.weights.z);
      const out = (b as Vector3)
        .sub(a as Vector3)
        .cross((c as Vector3).sub(a as Vector3))
        .normalize()
        .multiplyScalar(p.out);
      points.push(at.addScaledVector(out, ABOVE * 1.18));
      outs.push(out);
    }
    points.push(this.#on.localToWorld(this.#ends[0].clone()));
    outs.push(new Vector3(0, 0, -1).transformDirection(this.#on.matrixWorld));
    const curve = new CatmullRomCurve3(points, false, "centripetal");
    const [pos, normal, way] = ["position", "normal", "way"].map((k) => this.#geometry.getAttribute(k)) as [
      BufferAttribute,
      BufferAttribute,
      BufferAttribute,
    ];
    const last = points.length - 1;
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS;
      const at = curve.getPoint(t, v1);
      const along = curve.getTangent(t, v2);
      const k = Math.min(last - 1, Math.floor(t * last));
      const out = v3.copy(outs[k] as Vector3).lerp(outs[k + 1] as Vector3, t * last - k);
      out.addScaledVector(along, -out.dot(along)).normalize();
      const side = v4.crossVectors(along, out);
      const w = WIDE * (i === 0 || i === STEPS ? 0.6 : 1);
      [
        [w, 0.0022],
        [w, -0.0022],
        [-w, -0.0022],
        [-w, 0.0022],
      ].forEach(([s, u], j) => {
        const q = i * 4 + j;
        pos.setXYZ(
          q,
          at.x + side.x * (s as number) + out.x * (u as number),
          at.y + side.y * (s as number) + out.y * (u as number),
          at.z + side.z * (s as number) + out.z * (u as number),
        );
        normal.setXYZ(q, out.x, out.y, out.z);
        const e = Math.sign(s as number);
        way.setXYZ(q, side.x * e, side.y * e, side.z * e);
      });
    }
    for (const a of [pos, normal, way]) a.needsUpdate = true;
  }
  dispose() {
    this.#geometry.dispose();
  }
}

/** The first place on the clothes that a ray meets. */
function land(cloth: SkinnedMesh[], ray: Ray): Pin | null {
  let best: Pin | null = null;
  let near = Infinity;
  const [a, b, c, hit] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  for (const mesh of cloth) {
    const index = mesh.geometry.index as BufferAttribute;
    const all = Array.from({ length: mesh.geometry.getAttribute("position").count }, (_, i) =>
      mesh.getVertexPosition(i, new Vector3()),
    );
    for (let i = 0; i < index.count; i += 3) {
      const corners: Pin["corners"] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      a.copy(all[corners[0]] as Vector3);
      b.copy(all[corners[1]] as Vector3);
      c.copy(all[corners[2]] as Vector3);
      if (!ray.intersectTriangle(a, b, c, false, hit)) continue;
      const far = hit.distanceTo(ray.origin);
      if (far >= near) continue;
      near = far;
      best = {
        mesh,
        corners,
        weights: new Vector3(area(hit, b, c), area(a, hit, c), area(a, b, hit)).divideScalar(area(a, b, c)),
        out: -Math.sign(b.clone().sub(a).cross(c.clone().sub(a)).dot(ray.direction)) || 1,
      };
    }
  }
  return best;
}
const area = (a: Vector3, b: Vector3, c: Vector3) =>
  b.clone().sub(a).cross(c.clone().sub(a)).length() || 1e-9;
const corner = [new Vector3(), new Vector3(), new Vector3()];
const [v1, v2, v3, v4] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
