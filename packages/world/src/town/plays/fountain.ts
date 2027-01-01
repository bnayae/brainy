import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Shot, Stage } from "../live";
import type { Hue } from "./paint";

/** The wheel of eight equal parts in the street of the fractions: where its middle is, and how far its water reaches. */
export const WHEEL = { x: 14.2, z: 1.6, r: 5.46, hub: 0.95 } as const;
const PARTS = 8;
const PART = (2 * Math.PI) / PARTS;
/** The parts are counted the way a clock goes, from the west. The first three of them are lower, and are wet when nobody is there. */
const FIRST = 6;
const WET = [0, 1, 2];
const LOW = 0.14;
/** What is seen of those three when they are dry. */
const FLOOR = 0.09;
const HIGH = 0.245;
/** Over the water and over the stones between the parts. */
const OVER = 0.36;
/** How long it takes until the water has reached the edge, in seconds. */
const FLOODS = 0.7;

/** Which way a part looks from the middle, as an angle from the north, the way a clock goes. */
const wayOf = (part: number, k = 0.5) => (((part + FIRST) % PARTS) + k) * PART;
/** The middle of a part, or null on the hub and beside the wheel. */
export const middleOf = (part: number): [x: number, z: number] => [
  WHEEL.x + Math.sin(wayOf(part)) * 3.5,
  WHEEL.z - Math.cos(wayOf(part)) * 3.5,
];
export function partAt(x: number, z: number): number | null {
  const [dx, dz] = [x - WHEEL.x, z - WHEEL.z];
  const far = Math.hypot(dx, dz);
  if (far < WHEEL.hub * 0.7 || far > WHEEL.r + 0.25) return null;
  const a = Math.atan2(dx, -dz);
  return (Math.floor((a + 2 * Math.PI) / PART) + PARTS - FIRST) % PARTS;
}

/** A line of light around a part. Broken: it isn't there yet, or shouldn't be. */
export interface Edge {
  hue: Hue;
  broken?: boolean;
  /** It comes and goes, and calls. */
  calls?: boolean;
}

/** The fountain while one plays there: each of its parts is flooded or dries by itself. */
export class Fountain {
  readonly #group = new T.Group();
  readonly #calm: boolean;
  /** How much of each part is under water, and how much of it the shapes show. */
  readonly #much = Array.from({ length: PARTS }, (_, i): number => (WET.includes(i) ? 1 : 0));
  #shown = "";
  /** The water of all the parts, drawn in one go, and all the jets in it. */
  readonly #lies: Pool | null = null;
  readonly #leaps: Pool | null = null;
  readonly #edges: { mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; to: Edge | null }[];
  readonly #cuts: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[];
  readonly #floor: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  #cut = 0;
  #wet: readonly number[] = WET;
  #time = 0;

  constructor({ scene, calm }: Stage) {
    this.#calm = calm;
    this.#group.position.set(WHEEL.x, 0, WHEEL.z);
    const { waters } = scene;
    if (waters) {
      const all = Array.from({ length: PARTS }, (_, i) => i);
      this.#lies = pool(all.map(wedge), waters.lies.material);
      this.#leaps = pool(all.map(jets), waters.pours.material);
      this.#leaps.mesh.renderOrder = 3;
      this.#group.add(this.#lies.mesh, this.#leaps.mesh);
      // Each part has its own water now. The canal is under the ground, and stays.
      const { geometry } = waters.lies;
      const at = geometry.getAttribute("position");
      const index = [...(geometry.getIndex()?.array ?? [])];
      geometry.setIndex(index.filter((_, k) => at.getY(index[k - (k % 3)] as number) < 0));
      waters.pours.visible = false;
      // What ripples shows the mirror, so the mirror doesn't see it.
      scene.flat.push(this.#lies.mesh);
    }
    this.#floor = new T.Mesh(
      new T.CircleGeometry(
        WHEEL.r + 0.06,
        30,
        Math.PI / 2 - wayOf(WET.length - 1, 1),
        PART * WET.length,
      ).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ map: tiles() }),
    );
    this.#floor.position.y = FLOOR;
    this.#group.add(this.#floor);
    const line = ribbon();
    this.#edges = Array.from({ length: PARTS }, (_, i) => {
      const mesh = new T.Mesh(line, glowing());
      mesh.rotation.y = -wayOf(i, 0);
      mesh.position.y = OVER;
      mesh.renderOrder = 4;
      mesh.visible = false;
      this.#group.add(mesh);
      return { mesh, to: null };
    });
    this.#cuts = [0, Math.PI / 2].map((turn) => {
      const mesh = new T.Mesh(
        new T.PlaneGeometry(0.2, WHEEL.r * 2).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: "#ffd24a", transparent: true, opacity: 0, depthWrite: false }),
      );
      mesh.rotation.y = turn;
      mesh.position.y = OVER + 0.01;
      mesh.renderOrder = 5;
      mesh.visible = false;
      this.#group.add(mesh);
      return mesh;
    });
    scene.scene.add(this.#group);
    scene.glows.push(this.#group);
    this.step(0);
  }
  /** These parts are under water. */
  flood(parts: readonly number[]) {
    this.#wet = parts;
  }
  edges(of: (part: number) => Edge | null) {
    this.#edges.forEach((e, i) => {
      e.to = of(i);
      if (!e.to) return;
      const { hue, broken } = e.to;
      const u = e.mesh.material.uniforms as Record<string, T.IUniform>;
      (u.hue as T.IUniform<T.Vector3>).value.set(...hue);
      (u.broken as T.IUniform<number>).value = broken ? 1 : 0;
    });
  }
  /** Lines of light that cut the wheel into so many parts: 2, 4, or none. */
  cut(parts: 0 | 2 | 4) {
    this.#cut = parts;
  }
  step(dt: number) {
    this.#time += dt;
    this.#much.forEach((was, i) => {
      const to = this.#wet.includes(i) ? 1 : 0;
      this.#much[i] = this.#calm
        ? to
        : Math.min(1, Math.max(0, was + Math.sign(to - was) * Math.min(dt / FLOODS, Math.abs(to - was))));
    });
    this.#pour();
    const soft = this.#calm ? 1 : 1 - Math.exp(-dt * 12);
    for (const { mesh, to } of this.#edges) {
      const much = mesh.material.uniforms.much as T.IUniform<number>;
      const calls = to?.calls && !this.#calm ? 0.62 + 0.38 * Math.sin(this.#time * 4.4) : 1;
      much.value += ((to ? calls : 0) - much.value) * soft;
      mesh.visible = much.value > 0.01;
    }
    this.#cuts.forEach(({ material }, i) => {
      const to = this.#cut === 4 || (this.#cut === 2 && i === 1) ? 1 : 0;
      material.opacity += (to - material.opacity) * soft;
      const mesh = this.#cuts[i];
      if (mesh) mesh.visible = material.opacity > 0.01;
    });
  }
  /** The water comes out of the middle of each part, and its jets rise with it. Nothing is counted again that stands still. */
  #pour() {
    const shown = this.#much.join();
    if (shown === this.#shown || !this.#lies || !this.#leaps) return;
    this.#shown = shown;
    const k = this.#much.map((much) => much * much * (3 - 2 * much)).map((v) => (v > 0.001 ? v : 0));
    move(this.#lies, (at, n, [x, y, z], part) => at.setXYZ(n, x * (k[part] ?? 0), y, z * (k[part] ?? 0)));
    move(this.#leaps, (at, n, [x, y, z], part) => {
      const foot = levelOf(part);
      at.setXYZ(n, x, foot + (y - foot) * (k[part] ?? 0) ** 2, z);
    });
  }
  /** All of the wheel, and the circles in front of it. */
  shot(upright: boolean): Shot {
    return upright
      ? { from: [WHEEL.x, 13.6, 17.8], to: [WHEEL.x, 0, 5.1], fov: 62 }
      : { from: [WHEEL.x, 8.6, 17.2], to: [WHEEL.x, 0, 5.3], fov: 50 };
  }
  dispose() {
    for (const p of [this.#lies, this.#leaps]) p?.mesh.geometry.dispose();
    for (const { mesh } of this.#edges) mesh.material.dispose();
    this.#edges[0]?.mesh.geometry.dispose();
    this.#floor.material.map?.dispose();
    this.#floor.material.dispose();
    this.#floor.geometry.dispose();
    for (const o of this.#cuts) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}

/** How high the water of a part is. */
const levelOf = (part: number) => (WET.includes(part) ? LOW : HIGH);
/** The water of one part. Here the angles go against the clock, from the east. */
const wedge = (part: number) =>
  new T.CircleGeometry(WHEEL.r + 0.03, 10, Math.PI / 2 - wayOf(part, 1) + 0.015, PART - 0.03)
    .rotateX(-Math.PI / 2)
    .translate(0, levelOf(part), 0);

/** What is alike in all the parts, in one shape: how it is when a part is full, and how many points each part has. */
interface Pool {
  mesh: T.Mesh;
  full: Float32Array;
  each: number;
}
function pool(parts: readonly T.BufferGeometry[], paint: T.Material): Pool {
  const all = mergeGeometries([...parts]);
  const at = all.getAttribute("position");
  return { mesh: new T.Mesh(all, paint), full: Float32Array.from(at.array), each: at.count / parts.length };
}
type Point = readonly [x: number, y: number, z: number];
function move(
  { mesh, full, each }: Pool,
  to: (at: T.BufferAttribute | T.InterleavedBufferAttribute, n: number, full: Point, part: number) => void,
) {
  const at = mesh.geometry.getAttribute("position");
  for (let n = 0; n < at.count; n++) {
    const [x = 0, y = 0, z = 0] = full.subarray(n * 3, n * 3 + 3);
    to(at, n, [x, y, z], Math.floor(n / each));
  }
  at.needsUpdate = true;
}

/** The floor of the pool: small bricks as in the other parts, in the green of old copper. */
function tiles(): T.CanvasTexture {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  g.fillStyle = "#3c5a63";
  g.fillRect(0, 0, size, size);
  const [wide, high] = [size / 26, size / 48];
  for (let row = 0; row < 48; row++)
    for (let i = -1; i < 27; i++) {
      // The same bricks every time, and no two beside each other alike.
      const k = Math.abs(Math.sin(row * 12.9898 + i * 78.233) * 43758.5453) % 1;
      g.fillStyle = `hsl(${178 + k * 10} ${20 + k * 7}% ${50 + k * 9}%)`;
      g.beginPath();
      g.roundRect((i + (row % 2) / 2) * wide + 1.6, row * high + 1.6, wide - 3.2, high - 3.2, 3);
      g.fill();
      g.fillStyle = "rgb(255 255 255 / 0.13)";
      g.fillRect((i + (row % 2) / 2) * wide + 4, row * high + 3, wide * 0.7, 1.6);
    }
  // The rim keeps the light away.
  const shade = g.createRadialGradient(size / 2, size / 2, size * 0.36, size / 2, size / 2, size / 2);
  shade.addColorStop(0, "rgb(24 30 52 / 0)");
  shade.addColorStop(1, "rgb(24 30 52 / 0.5)");
  g.fillStyle = shade;
  g.fillRect(0, 0, size, size);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** Two small jets in a part: each of them two planes that cross, painted as the other ones in the street are. */
function jets(part: number) {
  const g = new T.BufferGeometry();
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (const [far, aside, high] of [
    [2.3, part % 2 ? 0.34 : 0.62, 1.1],
    [4.1, part % 2 ? 0.64 : 0.36, 1.6],
  ] as const) {
    const a = wayOf(part, aside);
    const [x, z] = [Math.sin(a) * far, -Math.cos(a) * far];
    for (const turn of [a, a + Math.PI / 2]) {
      const o = at.length / 3;
      for (const v of [0, 1])
        for (const u of [0, 1]) {
          at.push(
            x + (u - 0.5) * 0.62 * Math.cos(turn),
            levelOf(part) + (1 - v) * high,
            z + (u - 0.5) * 0.62 * Math.sin(turn),
          );
          uv.push(u, v);
        }
      index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  // Every one of them has a beat of its own.
  g.setAttribute(
    "shade",
    new T.Float32BufferAttribute(
      at.filter((_, i) => i % 3 === 0).map((_, i) => 1 + part * 2 + Math.floor(i / 8)),
      1,
    ),
  );
  g.setIndex(index);
  return g;
}
/** A band around one part, a little inside of it. The first part begins in the north. */
function ribbon() {
  const [near, far, aside] = [WHEEL.hub + 0.18, WHEEL.r - 0.16, 0.14];
  const point = (r: number, a: number): [number, number] => [Math.sin(a) * r, -Math.cos(a) * r];
  const [a, b] = [(r: number) => aside / r, (r: number) => PART - aside / r];
  const way = [
    point(near, a(near)),
    ...Array.from({ length: 11 }, (_, i) => point(far, a(far) + ((b(far) - a(far)) * i) / 10)),
    point(near, b(near)),
  ];
  const xyz: number[] = [];
  const along: number[] = [];
  const index: number[] = [];
  let gone = 0;
  // Every side has its own four points, so that a corner is never pulled thin.
  way.forEach(([x, z], i) => {
    const [p, q] = way[(i + 1) % way.length] as [number, number];
    const long = Math.hypot(p - x, q - z);
    const [u, v] = [((p - x) / long) * 0.2, ((q - z) / long) * 0.2];
    const o = xyz.length / 3;
    for (const [e, f, t] of [
      [x, z, 0],
      [p, q, long],
    ] as const)
      for (const side of [-1, 1]) {
        xyz.push(e - v * side, 0, f + u * side);
        along.push(gone + t, side);
      }
    index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    gone += long;
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("along", new T.Float32BufferAttribute(along, 2));
  g.setIndex(index);
  return g;
}
const glowing = () =>
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { hue: { value: new T.Vector3(1, 1, 1) }, much: { value: 0 }, broken: { value: 0 } },
    vertexShader:
      "attribute vec2 along;varying vec2 v;void main(){v=along;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "uniform vec3 hue;uniform float much,broken;varying vec2 v;void main(){float e=abs(v.y),w=fwidth(e),line=smoothstep(.42+w,.42-w,e),soft=exp(-e*e*3.2)*.34*(1.-smoothstep(.8,1.,e)),gap=mix(1.,smoothstep(.0,.08,abs(fract(v.x/.62)-.5)-.17),broken);gl_FragColor=vec4(mix(hue,vec3(1.),line*.28),max(line*gap,soft)*much);}",
  });
