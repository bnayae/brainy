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
import { type Brick, brickAt, bricksOf, NEAR as NEAR_BRICKS, times } from "./bricks";
import type { Part } from "./data";
import type { PlaceScene } from "./scene";

/** What comes down in the street of the fractions. The place doesn't draw it, these do. */
export interface Falls {
  /** The shadows of the street are worked out now. After that it is as it was before it came down. */
  ready(): void;
  /** `eye` sees the street as it is drawn now, and the player is at `x` and `z`. */
  step(dt: number, x: number, z: number, eye: Camera): void;
  dispose(): void;
}
type Plays = (name: "thud" | "place") => void;
const made: Record<
  string,
  new (
    part: Part,
    place: PlaceScene,
    map: Texture | undefined,
    calm: boolean,
    sound: Plays,
  ) => Falls
> = {
  get "sign-broken"() {
    return Breaking;
  },
  get "loose-bricks"() {
    return Bricks;
  },
};
/** Takes out of the parts what comes down, and makes it once the place is there. */
export const fallsOf = (parts: readonly Part[]) => parts.filter((p) => p.name in made);
export const makeFalls = (
  part: Part,
  place: PlaceScene,
  map: Texture | undefined,
  calm: boolean,
  sound: Plays,
) => {
  const Made = made[part.name];
  return Made && new Made(part, place, map, calm, sound);
};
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
export class Breaking implements Falls {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  readonly #xyz: Float32Array;
  readonly #was: Float32Array;
  readonly #belongs: (Belongs | null)[];
  /** The points of each piece in its own measure. */
  readonly #own: number[][][] = [];
  /** What the pieces shade on the ground under them. The shadows of the street are worked out once, and these move. */
  readonly #under = new Shades(pieces.length);
  /** How much of the shape is the board. The rest are the pieces. */
  readonly #board: number;
  readonly #calm: boolean;
  readonly #sound: Plays;
  #time = -1;
  readonly #middle: Vector3;
  readonly #at = new Vector3();

  constructor(part: Part, place: PlaceScene, map: Texture | undefined, calm: boolean, sound: Plays) {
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
    this.mesh.add(this.#under.mesh);
    place.scene.add(this.mesh);
    place.glows.push(this.#under.mesh);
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
      if (!seen(this.#middle, eye, this.#at)) return;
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
    for (const { geometry, material } of [this.mesh, this.#under.mesh]) {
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
      this.#under.put(i, x, y, z, WIDE);
    });
    this.#under.mesh.visible = this.#calm || t > 0;
    (this.mesh.geometry.getAttribute("position") as BufferAttribute).needsUpdate = true;
  }
}
/** How far from its middle a piece shades the ground, in metres. */
const WIDE = 0.4;
/** What lies or falls shades the ground under it, each thing with a soft spot of its own. */
class Shades {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  constructor(count: number) {
    const shape = new BufferGeometry();
    shape.setAttribute("position", new BufferAttribute(new Float32Array(count * 12), 3));
    shape.setAttribute("much", new BufferAttribute(new Float32Array(count * 4), 1));
    const all = Array.from({ length: count }, (_, i) => i);
    const across = all.flatMap(() => [-1, 1, 1, 1, -1, -1, 1, -1]);
    shape.setAttribute("across", new BufferAttribute(new Float32Array(across), 2));
    shape.setIndex(all.flatMap((i) => [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k)));
    this.mesh = new Mesh(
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
    this.mesh.frustumCulled = false;
  }
  /** The thing `i` is at this point, and this wide. The higher it is, the wider and the fainter. */
  put(i: number, x: number, y: number, z: number, wide: number) {
    const near = Math.max(0, 1 - y / 2.4);
    const far = wide * (1.5 - near / 2);
    const { position: at, much } = this.mesh.geometry.attributes as Record<string, BufferAttribute>;
    if (!at || !much) return;
    for (let k = 0; k < 4; k++) {
      at.setXYZ(i * 4 + k, x + (k % 2 ? far : -far), 0.012, z + (k < 2 ? far : -far));
      much.setX(i * 4 + k, near * near);
    }
    at.needsUpdate = true;
    much.needsUpdate = true;
  }
}

/**
 * In the painting of the walls a brick and a stone of plaster are each seen well from one side, so all of their sides
 * wear it: the four corners from the left and from the top, around the painted face, its longer side first.
 */
const FACES = {
  brick: [1133.1, 50.6, 1161, 41.9, 1164.1, 53.9, 1135.6, 62.3],
  stone: [1022.9, 79.2, 1032.1, 62.4, 1047.9, 70.9, 1037.1, 85.5],
};
/** These are stones in the painting, and the rest are bricks. */
const STONES = [12, 15, 17, 18, 19];
/** The six sides of a box: which way it looks, and along which of its own ways it is shorter and longer. */
const SIDES = [
  [0, 1, 2],
  [1, 0, 2],
  [2, 0, 1],
] as const;

/** The bricks that hang between the halves of the broken house. They come down when someone is near and sees them. */
class Bricks implements Falls {
  readonly #mesh: Mesh<BufferGeometry, ShaderMaterial>;
  readonly #all: Brick[];
  /** The corners of all sides of each, in its own measure. */
  readonly #own: Vector3[][];
  readonly #under: Shades;
  readonly #lands: number[];
  readonly #rests: number;
  readonly #calm: boolean;
  readonly #sound: Plays;
  readonly #middle: Vector3;
  readonly #at = new Vector3();
  #time = -1;

  constructor(part: Part, place: PlaceScene, map: Texture | undefined, calm: boolean, sound: Plays) {
    this.#calm = calm;
    this.#sound = sound;
    this.#all = bricksOf(part.xyz, part.index);
    const when = this.#all.map((b) => times(b));
    // The ground is heard when the first one hits it, in the middle of it, and at the last one.
    const lands = when.map((w) => w.lands).sort((a, b) => a - b);
    this.#lands = [0, 0.5, 1].map((k) => lands[Math.round(k * (lands.length - 1))] as number);
    this.#rests = Math.max(...when.map((w) => w.rests));
    this.#under = new Shades(this.#all.length);
    const uv: number[] = [];
    const index: number[] = [];
    this.#own = this.#all.map(({ half }, i) => {
      const face = FACES[STONES.includes(i) ? "stone" : "brick"];
      const own: Vector3[] = [];
      for (const [out, short, long] of SIDES)
        for (const side of [1, -1]) {
          const first = i * 24 + own.length;
          [
            [-1, 1],
            [1, 1],
            [1, -1],
            [-1, -1],
          ].forEach(([l = 0, k = 0], c) => {
            const v = new Vector3().setComponent(out, side * half.getComponent(out));
            v.setComponent(long, l * half.getComponent(long)).setComponent(
              short,
              k * half.getComponent(short),
            );
            own.push(v);
            uv.push((face[c * 2] ?? 0) / 1300, 1 - (face[c * 2 + 1] ?? 0) / 731);
          });
          const [p, q, r] = own.slice(-4) as [Vector3, Vector3, Vector3];
          const looks = q.clone().sub(p).cross(r.clone().sub(p)).getComponent(out) * side > 0;
          index.push(...(looks ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((k) => first + k));
        }
      return own;
    });
    const shape = new BufferGeometry();
    shape.setAttribute("position", new BufferAttribute(new Float32Array((uv.length / 2) * 3), 3));
    shape.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
    shape.setAttribute("shade", new BufferAttribute(new Uint8Array(uv.length / 2).fill(255), 1, true));
    shape.setIndex(new BufferAttribute(new Uint16Array(index), 1));
    shape.boundingSphere = new Sphere(new Vector3(0, 5, 0), 8);
    this.#mesh = new Mesh(shape, place.painted(map));
    const [x = 0, y = 0, z = 0, turn = 0] = part.spots[0] ?? [];
    this.#mesh.position.set(x, y, z);
    this.#mesh.rotation.y = turn;
    this.#middle = new Vector3(x, y + 4.5, z);
    this.#mesh.add(this.#under.mesh);
    place.scene.add(this.#mesh);
    place.glows.push(this.#under.mesh);
    this.#pose(this.#rests);
  }
  ready() {
    if (!this.#calm) this.#pose(0);
  }
  step(dt: number, x: number, z: number, eye: Camera) {
    if (this.#calm || this.#time >= this.#rests) return;
    if (this.#time < 0) {
      if (Math.hypot(this.#middle.x - x, this.#middle.z - z) > NEAR_BRICKS) return;
      if (!seen(this.#middle, eye, this.#at)) return;
      this.#time = 0;
      return;
    }
    const before = this.#time;
    this.#time = Math.min(this.#rests, before + Math.min(dt, 0.1));
    this.#lands.forEach((at, i) => {
      if (before < at && this.#time >= at) this.#sound(i ? "place" : "thud");
    });
    this.#pose(this.#time);
  }
  dispose() {
    for (const { geometry, material } of [this.#mesh, this.#under.mesh]) {
      geometry.dispose();
      material.dispose();
    }
  }
  #pose(t: number) {
    const to = this.#mesh.geometry.getAttribute("position") as BufferAttribute;
    this.#all.forEach((b, i) => {
      const { at, turn } = brickAt(b, t, i);
      this.#own[i]?.forEach((v, k) => {
        const p = this.#at.copy(v).applyQuaternion(turn).add(at);
        to.setXYZ(i * 24 + k, p.x, p.y, p.z);
      });
      this.#under.put(i, at.x, at.y, at.z, b.half.z * 1.25);
    });
    to.needsUpdate = true;
  }
}
/** Someone who looks through this eye sees the point, and not only at the edge. */
function seen(point: Vector3, eye: Camera, by: Vector3): boolean {
  eye.updateMatrixWorld();
  const { x, y, z } = by.copy(point).project(eye);
  return z <= 1 && Math.abs(x) <= SEEN && Math.abs(y) <= 1;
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
