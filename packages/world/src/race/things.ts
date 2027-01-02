import * as T from "three";
import { bytes, kindOf } from "../street/load";
import { INK, ink, LIGHT, solid } from "../town/words/goods";
import { shapesOf } from "../town/words/models";

const files = {
  shapes: new URL("../../assets/race/things.bin", import.meta.url).href,
  painting: new URL("../../assets/race/things.avif", import.meta.url).href,
};
export const thingFiles = Object.values(files);

/** The things that the words mean. Made by model/things, and packed for the race by model/race/things.py. */
export class Things {
  readonly #shapes: ReadonlyMap<string, T.BufferGeometry>;
  readonly #map: T.Texture;
  constructor(shapes: ReadonlyMap<string, T.BufferGeometry>, map: T.Texture) {
    this.#shapes = shapes;
    this.#map = map;
  }
  static async load(signal: AbortSignal, count: (n: number) => void) {
    const [s, p] = await Promise.all([files.shapes, files.painting].map((u) => bytes(u, count, signal)));
    const image = await createImageBitmap(new Blob([p as ArrayBuffer], { type: kindOf(files.painting) }), {
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    });
    const map = new T.Texture(image);
    map.flipY = false;
    map.colorSpace = T.NoColorSpace;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return new Things(shapesOf(s as ArrayBuffer), map);
  }
  shape(name: string): T.BufferGeometry | undefined {
    return this.#shapes.get(name);
  }
  /** The same, made of less when it is a fine one: for many small ones at once. */
  few(name: string): T.BufferGeometry | undefined {
    return this.#shapes.get(`few-${name}`) ?? this.#shapes.get(name);
  }
  /** Some small ones of a thing, as many as `n`, that are drawn in one go. */
  some(n: number): Some {
    return new Some(this.#shapes.values().next().value as T.BufferGeometry, this.#map, n);
  }
  make(name: string): Thing {
    const shape = this.#shapes.get(name);
    if (!shape) throw new Error(`There is no "${name}"`);
    return new Thing(shape, this.#map);
  }
  dispose() {
    for (const s of this.#shapes.values()) s.dispose();
    this.#map.dispose();
  }
}

const put = new T.Matrix4();
const foot = new T.Matrix4();
const turned = new T.Quaternion();
const axis = new T.Vector3(0.25, 1, 0.1).normalize();
/** Some small ones of the same thing at once. */
export class Some {
  readonly mesh: T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>;
  #fits = 1;
  constructor(shape: T.BufferGeometry, map: T.Texture, n: number) {
    this.mesh = new T.InstancedMesh(
      shape,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: {
          map: { value: map },
          pale: { value: 0 },
          dark: { value: 0 },
          light: { value: LIGHT },
        },
        vertexShader: solid.vertex,
        fragmentShader: solid.fragment,
      }),
      n,
    );
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.visible = false;
  }
  be(shape: T.BufferGeometry) {
    this.mesh.geometry = shape;
    const { min, max } = shape.boundingBox as T.Box3;
    this.#fits = 1 / Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
    foot.makeTranslation(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2);
  }
  /** Where the middle of one of them is, how big it is in metres, and how far it turned. */
  put(i: number, at: T.Vector3, size: number, turn: number) {
    const k = Math.max(1e-4, size * this.#fits);
    put.compose(at, turned.setFromAxisAngle(axis, turn), new T.Vector3(k, k, k)).multiply(foot);
    this.mesh.setMatrixAt(i, put);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.mesh.dispose();
    this.mesh.material.dispose();
  }
}

/** One thing, in the two tones and the ink of the characters. It can light up while its word is said. */
export class Thing {
  readonly group = new T.Group();
  /** The ink around it. */
  readonly line: T.Mesh;
  readonly #lit = { value: 0 };
  /** How high and how wide it is, when its longest side is one metre. */
  readonly size: T.Vector3;
  /** How bright it is, from 0 to 1. */
  get lit() {
    return this.#lit.value;
  }
  set lit(v: number) {
    this.#lit.value = v;
  }
  constructor(shape: T.BufferGeometry, map: T.Texture) {
    const body = new T.Mesh(
      shape,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: {
          map: { value: map },
          pale: { value: 0 },
          dark: { value: 0 },
          light: { value: LIGHT },
          lit: this.#lit,
        },
        vertexShader: solid.vertex,
        // In the evening it has a light of its own, or one wouldn't see from afar what it is.
        fragmentShader: solid.fragment.replace("void main(){", "uniform float lit;void main(){").replace(
          "gl_FragColor=",
          // More light never burns a pale thing out: what is bright already gets only a little of it.
          "{float rim=pow(1.-max(0.,dot(N,E)),2.2);k=min(k,.97);k+=k*(1.-k)*.9*lit;k=mix(k,vec3(.42,.9,1.),rim*(.16+.5*lit));}gl_FragColor=",
        ),
      }),
    );
    const line = new T.Mesh(
      shape,
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: { wide: { value: INK } },
        vertexShader: ink.vertex,
        fragmentShader: ink.fragment,
      }),
    );
    this.line = line;
    const { min, max } = shape.boundingBox as T.Box3;
    const long = Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
    this.size = new T.Vector3().subVectors(max, min).divideScalar(long);
    for (const m of [body, line]) {
      m.scale.setScalar(1 / long);
      // Its foot is at the middle of its group.
      m.position.set(-(min.x + max.x) / 2 / long, -min.y / long, -(min.z + max.z) / 2 / long);
      this.group.add(m);
    }
  }
  dispose() {
    for (const m of this.group.children) ((m as T.Mesh).material as T.Material).dispose();
  }
}

type Put = readonly [
  name: string,
  size: number,
  x: number,
  y: number,
  z: number,
  turnY?: number,
  turnX?: number,
  turnZ?: number,
];
/**
 * What one meets on the way that wasn't said: both things of the pair. Mostly one is on the other, because it is funny, and
 * where one would hide the other they stand side by side. By the id of the pair, and sizes in metres.
 */
export const meetings: Readonly<Record<string, readonly [Put, Put]>> = {
  "ship-sheep": [
    ["ship", 5.4, 0, 0, 0, Math.PI / 2],
    ["sheep", 1.9, 0.2, 1.02, 0, -1.9],
  ],
  "cap-cup": [
    ["cap", 2.5, 0, 1.55, 0, -0.5],
    ["cup", 3.7, 0, 0, 0, 0.5],
  ],
  "bag-bug": [
    ["bag", 3.3, 0, 0, 0, 0.2],
    ["bug", 1.9, 0.1, 2.35, 0.25, -0.5, 0.55],
  ],
  "ball-bowl": [
    ["ball", 2.4, 0, 0.75, 0, 0.4],
    ["bowl", 3.9, 0, 0, 0],
  ],
  "pen-pan": [
    ["pen", 3.1, 0.25, 0.55, 0.1, 0.4, 0.1, -0.42],
    ["pan", 4.6, 0, 0, 0, -0.5],
  ],
  "three-tree": [
    ["three", 2.5, -1.45, 0, 0.5, 0.3],
    ["tree", 3.5, 1.25, 0, -0.2],
  ],
};
/** How big each thing is where it floats over its circle, next to the others. */
export const floats: Readonly<Record<string, readonly [size: number, turn: number, tilt?: number]>> = {
  ship: [3.3, 1.2, 0.2],
  sheep: [2.3, -0.5, 0.06],
  cap: [2.4, -0.6, 0.15],
  cup: [2.5, 0.5, 0.3],
  bag: [2.3, 0.3],
  bug: [2.5, 0.6, 0.55],
  ball: [2.2, 0.3],
  bowl: [2.7, 0, 0.35],
  pen: [2.5, 0.3, 0.1],
  pan: [2.9, -0.5, 0.75],
  three: [2.4, 0.15],
  tree: [2.7, 0.4],
};
