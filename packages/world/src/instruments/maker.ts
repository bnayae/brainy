import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  type ColorRepresentation,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  LatheGeometry,
  Matrix4,
  Path,
  Quaternion,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

export type XY = readonly [number, number];
export type XYZ = readonly [number, number, number];
/** How a surface answers to light: dull, lacquered, metal, or a light of its own. */
export const FINISH = { matte: 0, gloss: 1, metal: 2, glow: 3 } as const;
export type Finish = keyof typeof FINISH;

/** Where a part is: moved, and turned in degrees around x, y and z. */
export interface Put {
  at?: XYZ;
  turn?: XYZ;
  scale?: number | XYZ;
}
export interface Coat {
  color: ColorRepresentation;
  finish?: Finish;
  /** The colour of the edge that is cut off a plate. A little lighter than its face when it isn't given. */
  edge?: ColorRepresentation;
}

const DEG = Math.PI / 180;
export const place = ({ at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }: Put) =>
  new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(turn[0] * DEG, turn[1] * DEG, turn[2] * DEG)),
    typeof scale === "number" ? new Vector3(scale, scale, scale) : new Vector3(...scale),
  );

/** Builds a hard thing out of cut plates, turned parts and pipes, and paints each one. Everything ends in one geometry. */
export class Maker {
  #xyz: number[] = [];
  #normal: number[] = [];
  #paint: number[] = [];
  #stack: Matrix4[] = [new Matrix4()];

  /** Everything that is made inside of `make` is moved together. */
  group(put: Put, make: () => void) {
    this.#stack.push((this.#stack.at(-1) as Matrix4).clone().multiply(place(put)));
    make();
    this.#stack.pop();
  }

  add(geometry: BufferGeometry, coat: Coat, put: Put = {}, crease = 38, edgeOf?: (n: Vector3) => boolean) {
    const m = (this.#stack.at(-1) as Matrix4).clone().multiply(place(put));
    const flat = toCreasedNormals(geometry, crease * DEG);
    const p = flat.getAttribute("position");
    const n = flat.getAttribute("normal");
    const color = new Color(coat.color);
    const edge = new Color(coat.edge ?? color.clone().lerp(new Color("#ffffff"), 0.22));
    const finish = FINISH[coat.finish ?? "matte"] / 3;
    const v = new Vector3();
    const flip = m.determinant() < 0;
    for (let i = 0; i < p.count; i += 3)
      for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
        v.fromBufferAttribute(n, i + k);
        const c = edgeOf?.(v) ? edge : color;
        this.#paint.push(c.r, c.g, c.b, finish);
        v.transformDirection(m);
        this.#normal.push(v.x, v.y, v.z);
        v.fromBufferAttribute(p, i + k).applyMatrix4(m);
        this.#xyz.push(v.x, v.y, v.z);
      }
    geometry.dispose();
  }

  /** A plate cut along an outline, from `back` to `front`, with its edges cut off by `bevel`. */
  plate(
    shape: Shape,
    back: number,
    front: number,
    bevel: number,
    coat: Coat,
    put: Put = {},
    { curve = 5, steps = 1 } = {},
  ) {
    const g = new ExtrudeGeometry(shape, {
      depth: front - back - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelOffset: -bevel,
      bevelSegments: steps,
      curveSegments: curve,
    });
    g.translate(0, 0, back + bevel);
    // The two faces stay flat, and only the walls between them are smoothed along the outline.
    const p = g.getAttribute("position");
    const parts: [number[], number[]] = [[], []];
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < p.count; i += 3) {
      const corners = [a, b, c].map((v, k) => v.fromBufferAttribute(p, i + k));
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      for (const v of corners) (parts[Math.abs(n.z) > 0.99 ? 0 : 1] as number[]).push(v.x, v.y, v.z);
    }
    g.dispose();
    for (const xyz of parts) {
      const part = new BufferGeometry();
      part.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
      this.add(part, coat, put, 34, (n) => Math.abs(n.z) > 0.15 && Math.abs(n.z) < 0.96);
    }
  }
  /** A box around its middle, with cut edges unless `bevel` is 0. A small one far away doesn't need them. */
  box([w, h, d]: XYZ, bevel: number, coat: Coat, put: Put = {}) {
    if (!bevel) return this.add(new BoxGeometry(w, h, d).toNonIndexed(), coat, put);
    this.plate(rounded(w, h, bevel, 1), -d / 2, d / 2, bevel, coat, put, { curve: 1 });
  }
  /** Turned around y: points of [radius, height]. */
  lathe(points: readonly XY[], sides: number, coat: Coat, put: Put = {}, crease = 38) {
    this.add(
      new LatheGeometry(
        points.map(([r, y]) => new Vector2(r, y)),
        sides,
      ),
      coat,
      put,
      crease,
    );
  }
  ball(radius: number, coat: Coat, put: Put = {}, sides = 10) {
    this.add(new SphereGeometry(radius, sides, Math.round(sides * 0.7)), coat, put, 80);
  }
  /** A straight round bar between two points. */
  rod(a: XYZ, b: XYZ, r: number, coat: Coat, sides = 8, r2 = r) {
    const from = new Vector3(...a);
    const way = new Vector3(...b).sub(from);
    const g = new CylinderGeometry(r2, r, way.length(), sides, 1);
    g.applyMatrix4(
      new Matrix4().compose(
        from.clone().addScaledVector(way, 0.5),
        new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize()),
        new Vector3(1, 1, 1),
      ),
    );
    this.add(g, coat, {}, 50);
  }
  /** A pipe or a cable through points. */
  pipe(points: readonly XYZ[], r: number, coat: Coat, { sides = 6, steps = 0, closed = false } = {}) {
    const curve = new CatmullRomCurve3(
      points.map((p) => new Vector3(...p)),
      closed,
      "centripetal",
    );
    this.add(new TubeGeometry(curve, steps || points.length * 4, r, sides, closed), coat, {}, 80);
  }
  /** A skin over rings of points, all with the same number of them. Closed at both ends. */
  loft(rings: readonly (readonly XYZ[])[], coat: Coat, closed = false) {
    const xyz: number[] = [];
    const tri = (...p: (XYZ | undefined)[]) => {
      for (const q of p) xyz.push(...(q as XYZ));
    };
    for (let i = 0; i + 1 < rings.length; i++) {
      const [a, b] = [rings[i] as XYZ[], rings[i + 1] as XYZ[]];
      const n = a.length;
      for (let k = 0; k < (closed ? n : n - 1); k++) {
        const j = (k + 1) % n;
        tri(a[k], b[j], b[k]);
        tri(a[k], a[j], b[j]);
      }
    }
    for (const [r, way] of [
      [rings[0], 1],
      [rings.at(-1), 0],
    ] as const) {
      const e = r as XYZ[];
      for (let k = 1; k + 1 < e.length; k++) tri(e[0], ...(way ? [e[k + 1], e[k]] : [e[k], e[k + 1]]));
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
    this.add(g, coat);
  }
  /** A flat line of light or paint that lies on z, along an outline. */
  ribbon(points: readonly XY[], z: number, wide: number, coat: Coat, closed = true) {
    const n = points.length;
    const at = (i: number) =>
      new Vector2(...(points[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))] as XY));
    const xyz: number[] = [];
    const side = (i: number) => {
      const [a, b, c] = [at(i - 1), at(i), at(i + 1)];
      const u = b.clone().sub(a);
      const w = c.clone().sub(b);
      if (u.lengthSq() < 1e-12) u.copy(w);
      if (w.lengthSq() < 1e-12) w.copy(u);
      u.normalize();
      w.normalize();
      const out = new Vector2(-u.y - w.y, u.x + w.x).normalize();
      const k = wide / 2 / Math.max(0.35, out.dot(new Vector2(-u.y, u.x)));
      return [b.clone().addScaledVector(out, k), b.clone().addScaledVector(out, -k)] as const;
    };
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b] = side(i);
      const [c, d] = side(i + 1);
      for (const q of [a, b, d, a, d, c]) xyz.push(q.x, q.y, z);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
    this.add(g, coat);
  }

  /** Everything so far as one geometry. `way` points out of the thing without seams, for the line around it. */
  done(): BufferGeometry {
    const count = this.#xyz.length / 3;
    const near = (v: number) => Math.round(v * 5000);
    const seen = new Map<string, number>();
    const spots = new Map<string, Vector3>();
    const v = new Vector3();
    const spot = (i: number) =>
      `${near(this.#xyz[i * 3] as number)},${near(this.#xyz[i * 3 + 1] as number)},${near(this.#xyz[i * 3 + 2] as number)}`;
    const keys: string[] = [];
    for (let i = 0; i < count; i++) {
      const k = spot(i);
      keys.push(k);
      const sum = spots.get(k) ?? new Vector3();
      const n = v.fromArray(this.#normal, i * 3);
      // Each direction counts once, however many triangles it was cut into.
      if (sum.lengthSq() === 0 || sum.clone().normalize().dot(n) < 0.999) sum.add(n);
      spots.set(k, sum);
    }
    const [xyz, normal, way, paint, index]: number[][] = [[], [], [], [], []];
    for (let i = 0; i < count; i++) {
      const n = v.fromArray(this.#normal, i * 3);
      const c = this.#paint.slice(i * 4, i * 4 + 4);
      const key = `${keys[i]}|${n
        .toArray()
        .map((x) => Math.round(x * 50))
        .join()}|${c.map((x) => Math.round(x * 255)).join()}`;
      let at = seen.get(key);
      if (at === undefined) {
        at = (xyz as number[]).length / 3;
        seen.set(key, at);
        (xyz as number[]).push(...this.#xyz.slice(i * 3, i * 3 + 3));
        (normal as number[]).push(n.x, n.y, n.z);
        (paint as number[]).push(...c);
        const w = (spots.get(keys[i] as string) as Vector3).clone().normalize();
        (way as number[]).push(w.x, w.y, w.z);
      }
      (index as number[]).push(at);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(xyz as number[]), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(normal as number[]), 3));
    g.setAttribute("way", new BufferAttribute(new Float32Array(way as number[]), 3));
    g.setAttribute("paint", new BufferAttribute(new Float32Array(paint as number[]), 4));
    g.setIndex(index as number[]);
    return g;
  }
}

/** An outline through points. A point with a third number is rounded by that much, in metres. */
export function outline(points: readonly (readonly [number, number, number?])[]): Shape {
  const n = points.length;
  const s = new Shape();
  points.forEach((p, i) => {
    const b = new Vector2(p[0], p[1]);
    const r = p[2] ?? 0;
    const near = (k: number) => {
      const q = points[(i + k + n) % n] as readonly [number, number, number?];
      const d = new Vector2(q[0], q[1]).sub(b);
      return b.clone().add(d.setLength(Math.min(r, d.length() * 0.5)));
    };
    const [a, c] = r ? [near(-1), near(1)] : [b, b];
    if (i) s.lineTo(a.x, a.y);
    else s.moveTo(a.x, a.y);
    if (r) s.quadraticCurveTo(b.x, b.y, c.x, c.y);
  });
  s.closePath();
  return s;
}
export function hole(shape: Shape, points: readonly (readonly [number, number, number?])[]) {
  shape.holes.push(new Path(outline(points).getPoints(4)));
  return shape;
}
/** The points of an outline, moved in by `by`, for a line that runs along its edge. */
export function inside(shape: Shape, by: number, curve = 5): XY[] {
  const all = shape.getPoints(curve);
  const points = all.filter((p, i) => p.distanceTo(all[(i + 1) % all.length] as Vector2) > 1e-4);
  const n = points.length;
  const area = points.reduce((s, p, i) => {
    const q = points[(i + 1) % n] as Vector2;
    return s + p.x * q.y - q.x * p.y;
  }, 0);
  return points.map((b, i) => {
    const u = b
      .clone()
      .sub(points[(i - 1 + n) % n] as Vector2)
      .normalize();
    const w = (points[(i + 1) % n] as Vector2).clone().sub(b).normalize();
    const out = new Vector2(-u.y - w.y, u.x + w.x).normalize();
    const k = (by * Math.sign(area)) / Math.max(0.45, out.dot(new Vector2(-u.y, u.x)));
    return [b.x + out.x * k, b.y + out.y * k];
  });
}
/** A rectangle around the middle. With `cut` 1 its corners are straight, and otherwise round. */
export function rounded(w: number, h: number, r: number, cut = 0): Shape {
  const [x, y] = [w / 2, h / 2];
  if (!cut)
    return outline([
      [-x, -y, r],
      [x, -y, r],
      [x, y, r],
      [-x, y, r],
    ]);
  return outline([
    [-x + r, -y],
    [x - r, -y],
    [x, -y + r],
    [x, y - r],
    [x - r, y],
    [-x + r, y],
    [-x, y - r],
    [-x, -y + r],
  ]);
}
