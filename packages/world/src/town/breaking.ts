import {
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Mesh,
  ShaderMaterial,
  Sphere,
  type Texture,
  Vector3,
} from "three";
import {
  type Belongs,
  belong,
  LANDS,
  NEAR,
  open,
  opened,
  piece,
  pieces,
  put,
  REST,
  SEEN,
  THICK,
} from "./breaks";
import type { Part } from "./data";
import type { PlaceScene } from "./scene";

/** The one sign that breaks. */
export const BREAKS = "sign-broken";
/** In its painting: a dot of ink, a dot of the red rim, and a piece of bare board, each from the left and from below. */
const INK = [650.5 / 1300, 1 - 692 / 731] as const;
const RIM = [22.5 / 1300, 1 - 160 / 731] as const;
const BARE = [68 / 1300, 1 - 128 / 731] as const;
/** How much of the painting a metre of the board is, along and up. */
const METRE = [0.0485, 0.0885] as const;
/** The line around a piece, in metres. */
const LINE = 0.016;

/**
 * The sign of the fractions. It hangs there cracked, breaks when someone comes near and looks at it, and its pieces fall
 * and stay on the ground: eight equal parts of one square. All of it is one shape in the painting that it had already, so
 * the phone draws it in one go, and what it shades in another. After it lies still nothing is worked out any more.
 */
export class Breaking {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  readonly #xyz: Float32Array;
  readonly #was: Float32Array;
  readonly #belongs: (Belongs | null)[];
  /** The points of each piece in its own measure. */
  readonly #own: number[][][] = [];
  /** What the pieces shade on the ground under them. The shadows of the street are worked out once, and these move. */
  readonly #under = shades();
  /** How much of the shape is the board. The rest are the pieces. */
  readonly #board: number;
  readonly #calm: boolean;
  readonly #sound: (name: "thud" | "place") => void;
  #time = -1;
  readonly #middle: Vector3;
  readonly #at = new Vector3();

  constructor(
    part: Part,
    place: PlaceScene,
    map: Texture | undefined,
    calm: boolean,
    sound: (name: "thud" | "place") => void,
  ) {
    this.#calm = calm;
    this.#sound = sound;
    const belongs = belong(part.xyz, part.index);
    const index = [...part.index].filter((_, k) => belongs[part.index[k - (k % 3)] as number]);
    this.#board = index.length;
    const uv = [...part.uv];
    const shade = [...part.shade];
    const old = belongs.length;
    for (const { corners } of pieces) {
      const own: number[][] = [];
      const point = (u: number, v: number, w: number, [a, b]: readonly [number, number]) => {
        own.push([u, v, w]);
        uv.push(a, b);
        shade.push(255);
        return old + this.#own.length * EACH + own.length - 1;
      };
      const inner = corners.map(([u, v]) => inset(corners, u, v));
      for (const side of [1, -1]) {
        const w = (side * THICK) / 2;
        const line = corners.map(([u, v]) => point(u, v, w, INK));
        const edge = inner.map(([u, v]) => point(u, v, w, INK));
        // It lies inside of its line, in the same plane.
        const face = inner.map(([u, v]) => point(u, v, w, [BARE[0] + u * METRE[0], BARE[1] + v * METRE[1]]));
        index.push(...face);
        line.forEach((a, i) => {
          const [b, c, d] = [line[(i + 1) % 3], edge[(i + 1) % 3], edge[i]] as [number, number, number];
          index.push(a, b, c, a, c, d);
        });
      }
      corners.forEach(([u, v], i) => {
        const [p, q] = corners[(i + 1) % 3] as [number, number];
        const four = [
          point(u, v, THICK / 2, RIM),
          point(p, q, THICK / 2, RIM),
          point(p, q, -THICK / 2, RIM),
          point(u, v, -THICK / 2, RIM),
        ] as const;
        index.push(four[0], four[1], four[2], four[0], four[2], four[3]);
      });
      this.#own.push(own);
    }
    this.#belongs = belongs;
    this.#was = part.xyz;
    this.#xyz = new Float32Array((uv.length / 2) * 3);
    const shape = new BufferGeometry();
    shape.setAttribute("position", new BufferAttribute(this.#xyz, 3));
    shape.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
    shape.setAttribute("shade", new BufferAttribute(new Uint8Array(shade), 1, true));
    shape.setIndex(new BufferAttribute(new Uint16Array(index), 1));
    shape.boundingSphere = new Sphere(new Vector3(0, 2.7, 0.5), 5);
    this.mesh = new Mesh(shape, place.painted(map));
    const [x = 0, y = 0, z = 0, turn = 0] = part.spots[0] ?? [];
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.y = turn;
    this.#middle = new Vector3(x, y + 3.6, z);
    this.mesh.add(this.#under);
    place.scene.add(this.mesh);
    place.glows.push(this.#under);
    this.#pose(REST);
    shape.setDrawRange(0, this.#board);
  }
  /** The shadow on the street is the one of the broken board, so it is worked out before the sign is whole again. */
  ready() {
    this.mesh.geometry.setDrawRange(0, Number.POSITIVE_INFINITY);
    if (!this.#calm) this.#pose(0);
  }
  /** `eye` sees the street as it is drawn now, and the player is at `x` and `z`. */
  step(dt: number, x: number, z: number, eye: Camera) {
    if (this.#calm || this.#time >= REST) return;
    if (this.#time < 0) {
      if (Math.hypot(this.#middle.x - x, this.#middle.z - z) > NEAR) return;
      eye.updateMatrixWorld();
      const { x: a, y: b, z: c } = this.#at.copy(this.#middle).project(eye);
      if (c > 1 || Math.abs(a) > SEEN || Math.abs(b) > 1) return;
      this.#time = 0;
      this.#sound("thud");
      return;
    }
    const before = this.#time;
    this.#time = Math.min(REST, before + Math.min(dt, 0.1));
    if (before < LANDS && this.#time >= LANDS) this.#sound("place");
    this.#pose(this.#time);
  }
  dispose() {
    for (const { geometry, material } of [this.mesh, this.#under]) {
      geometry.dispose();
      material.dispose();
    }
  }
  #pose(t: number) {
    const to = this.#xyz;
    const was = this.#was;
    const much = this.#calm ? 1 : open(t);
    this.#belongs.forEach((b, i) => {
      const [x, y, z] = [was[i * 3] ?? 0, was[i * 3 + 1] ?? 0, was[i * 3 + 2] ?? 0];
      if (!b) return;
      const [p, q] = b.goes ? opened(b.half, x, y, much) : [x, y];
      to.set([x + (p - x) * b.goes, y + (q - y) * b.goes, z], i * 3);
    });
    let n = this.#belongs.length * 3;
    this.#own.forEach((own, i) => {
      const lies = piece(i, this.#calm ? REST : t);
      for (const [u = 0, v = 0, w = 0] of own) {
        to.set(put(lies, u, v, w), n);
        n += 3;
      }
      const [x, y, z] = lies.at;
      const near = Math.max(0, 1 - y / 2.4);
      const far = WIDE * (1.5 - near / 2);
      const [at, much] = [
        this.#under.geometry.getAttribute("position"),
        this.#under.geometry.getAttribute("much"),
      ];
      for (let k = 0; k < 4; k++) {
        at.setXYZ(i * 4 + k, x + (k % 2 ? far : -far), 0.012, z + (k < 2 ? far : -far));
        much.setX(i * 4 + k, near * near);
      }
      at.needsUpdate = true;
      much.needsUpdate = true;
    });
    this.#under.visible = this.#calm || t > 0;
    (this.mesh.geometry.getAttribute("position") as BufferAttribute).needsUpdate = true;
  }
}
/** How far from its middle a piece shades the ground, in metres. */
const WIDE = 0.4;
function shades() {
  const shape = new BufferGeometry();
  const points = pieces.length * 4;
  shape.setAttribute("position", new BufferAttribute(new Float32Array(points * 3), 3));
  shape.setAttribute("much", new BufferAttribute(new Float32Array(points), 1));
  const across = pieces.flatMap(() => [-1, 1, 1, 1, -1, -1, 1, -1]);
  shape.setAttribute("across", new BufferAttribute(new Float32Array(across), 2));
  shape.setIndex(pieces.flatMap((_, i) => [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k)));
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      vertexShader:
        "attribute float much;attribute vec2 across;varying vec3 v;void main(){v=vec3(across,much);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec3 v;void main(){gl_FragColor=vec4(.16,.07,.16,.6*v.z*smoothstep(1.,.25,length(v.xy)));}",
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}
/** How many points a piece has: nine on each face, and four on each side. */
const EACH = 2 * 9 + 3 * 4;
/** A corner moved into its triangle, so that the line along both of its sides is equally wide. */
function inset(corners: readonly [number, number][], u: number, v: number): [number, number] {
  const ways = corners
    .filter(([a, b]) => a !== u || b !== v)
    .map(([a, b]) => {
      const l = Math.hypot(a - u, b - v);
      return [(a - u) / l, (b - v) / l] as const;
    });
  const [[a, b], [c, d]] = ways as [readonly [number, number], readonly [number, number]];
  const k = LINE / Math.abs(a * d - b * c);
  return [u + (a + c) * k, v + (b + d) * k];
}
