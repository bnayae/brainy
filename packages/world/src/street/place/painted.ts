import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  type Group,
  Matrix4,
  Mesh,
  NoColorSpace,
  Group as Pile,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from "three";
import type { Files } from "../../ahead";
import { type Blob3D, bytes, unpack } from "../load";
import type { Quality } from "../quality";
import { type Area, covered, dome, ground, leafy, standing, turning } from "./area";
import { Pictures, type Place } from "./place";
import { castersOf, type Shadows, shadows } from "./shadows";

export interface Painted {
  /** The shapes: made by packages/world/model/area.mjs. */
  area: string;
  /** The paintings by their name. */
  pictures: Record<string, string>;
  /** The painting that the things of the game are covered with. */
  cover: string;
  /** How many bytes all of it is. */
  size: number;
  /** The colour far away. */
  far: string;
}
type Surface = Mesh<BufferGeometry, ShaderMaterial>;

/**
 * An area of the world that was painted by hand. The paintings lie on simple shapes, and the light of the day is added
 * here: the sun, its shadows and a little mist. Which area it is stands in its file, and nothing here knows it.
 */
export class PaintedPlace implements Place {
  readonly group = new Pile();
  readonly files: Files;
  readonly size: number;
  readonly air: { color: string; far: number };
  cover?: ShaderMaterial;
  #o: Painted;
  #signal: AbortSignal;
  #pictures: Pictures;
  #count?: (n: number) => void;
  #area!: Area;
  /** Everything that wears a painting, by the name of the painting. */
  #worn: [name: string, material: ShaderMaterial][] = [];
  #solid: Surface[] = [];
  #trees!: Surface;
  #sky!: Mesh<SphereGeometry, ShaderMaterial>;
  /** Shared by all: where the shadows are, and the time for the wind. */
  #common = {
    depths: { value: null as Texture | null },
    sunsEye: { value: new Matrix4() },
    fine: { value: 1 },
    light: { value: null as Texture | null },
    time: { value: 0 },
    from: { value: new Vector3() },
  };
  #shadows?: Shadows;
  #fine = 0;

  constructor(options: Painted, signal: AbortSignal) {
    this.#o = options;
    this.files = [options.area, ...Object.values(options.pictures)];
    this.size = options.size;
    this.air = { color: options.far, far: 900 };
    this.#signal = signal;
    this.#pictures = new Pictures(signal);
  }

  async load(count: (n: number) => void) {
    this.#count = count;
    const blob = unpack(await bytes(this.#o.area, count, this.#signal));
    this.#area = blob.area as Area;
    const { sheets, mood, floor } = this.#area;
    const wall = covered(mood);
    for (const name of sheets) {
      const m = this.#wear(name, shape(blob, name), standing, wall);
      const how = blob[name] as { scale: number; move: [number, number, number] };
      m.position.set(...how.move);
      m.scale.setScalar(how.scale);
      this.#solid.push(m);
      if (name === this.#o.cover) this.cover = m.material;
    }
    this.#solid.push(this.#wear("tower", towers(this.#area), standing, wall));
    this.#trees = this.#wear("props", trees(this.#area), turning, leafy(mood));
    this.#wear("ground", floorOf(floor.edge, floor.rise), standing, ground(floor, mood));
    this.#sky = new Mesh(
      new SphereGeometry(400, 48, 24),
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        uniforms: { map: { value: null } },
        vertexShader: dome.vertex,
        fragmentShader: dome.fragment(mood),
      }),
    );
    this.#sky.renderOrder = -1;
    this.#sky.frustumCulled = false;
    this.#worn.push(["sky", this.#sky.material]);
    this.group.add(this.#sky);
  }
  #wear(name: string, geometry: BufferGeometry, vertexShader: string, fragmentShader: string): Surface {
    const material = new ShaderMaterial({
      side: DoubleSide,
      defines: { SHADOWS: 0 },
      uniforms: { ...this.#common, map: { value: null } },
      vertexShader,
      fragmentShader,
    });
    const m = new Mesh(geometry, material);
    m.frustumCulled = false;
    this.#worn.push([name, material]);
    this.group.add(m);
    return m;
  }

  async dress(q: Quality) {
    const maps = await Promise.all(
      this.#worn.map(([name]) => {
        const url = this.#o.pictures[name];
        if (!url) throw new Error(`There is no painting "${name}"`);
        return this.#pictures.get(url, 4096, this.#count, NoColorSpace);
      }),
    );
    if (this.#signal.aborted) return;
    this.#worn.forEach(([, material], i) => {
      (material.uniforms.map as { value: Texture | null }).value = maps[i] ?? null;
      if (material.defines.SHADOWS === q.shadows) return;
      material.defines.SHADOWS = q.shadows;
      material.needsUpdate = true;
    });
    this.#fine = q.shadowMap;
  }
  open(gl: WebGLRenderer, things: readonly Group[]) {
    if (this.#shadows && this.#common.fine.value === this.#fine) return;
    this.#shadows?.dispose();
    this.group.updateMatrixWorld(true);
    this.#shadows = shadows(
      gl,
      this.#area,
      [
        ...this.#solid.map((m) => ({ geometry: m.geometry, matrix: m.matrixWorld })),
        {
          geometry: this.#trees.geometry,
          trees: (this.#trees.material.uniforms.map as { value: Texture | null }).value,
        },
        ...castersOf(things),
      ],
      this.#fine,
      { standing, turning },
    );
    this.#common.depths.value = this.#shadows.depths;
    this.#common.light.value = this.#shadows.light;
    this.#common.sunsEye.value.copy(this.#shadows.cast);
    this.#common.fine.value = this.#fine;
  }
  follow(eye: Vector3) {
    this.#sky.position.copy(eye);
    this.#common.from.value.copy(eye);
  }
  step(dt: number, calm: boolean) {
    if (!calm) this.#common.time.value += dt;
  }
  dispose() {
    this.#pictures.dispose();
    this.#shadows?.dispose();
    for (const [, m] of this.#worn) m.dispose();
  }
}

function shape(blob: Blob3D, name: string) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(blob[`${name}P`] as Int16Array, 4, true));
  g.setAttribute("uv", new BufferAttribute(blob[`${name}U`] as Uint16Array, 2, true));
  g.setAttribute("shade", new BufferAttribute(blob[`${name}S`] as Uint8Array, 1, true));
  g.setIndex(new BufferAttribute(blob[`${name}I`] as Uint16Array, 1));
  return g;
}
/** Several shapes as one, all of them in full light. */
function join(all: BufferGeometry[]) {
  const [xyz, uv, index]: [number[], number[], number[]] = [[], [], []];
  for (const g of all) {
    const first = xyz.length / 3;
    xyz.push(...g.getAttribute("position").array);
    uv.push(...g.getAttribute("uv").array);
    for (const i of g.getIndex()?.array ?? []) index.push(i + first);
    g.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(xyz, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute("shade", new Float32BufferAttribute(new Float32Array(xyz.length / 3).fill(1), 1));
  g.setIndex(index);
  return g;
}
function towers({ towers }: Area) {
  return join(
    towers.map(([x, z, wide, high, twist = 0]) => {
      const g = new BoxGeometry(wide, high, wide, 1, twist ? 20 : 1, 1);
      const [at, n, uv] = [g.getAttribute("position"), g.getAttribute("normal"), g.getAttribute("uv")];
      for (let i = 0; i < at.count; i++) {
        const [a, y, b] = [at.getX(i), at.getY(i), at.getZ(i)];
        // The picture is 26 metres wide and 92 high. A roof is one dark dot of it.
        if (n.getY(i)) uv.setXY(i, 0.01, 0.001);
        else uv.setXY(i, (uv.getX(i) * wide) / 26, (uv.getY(i) * high) / 92);
        const t = (y / high + 0.5) * twist;
        at.setXYZ(i, a * Math.cos(t) - b * Math.sin(t), y, a * Math.sin(t) + b * Math.cos(t));
      }
      return g.translate(x, high / 2, z);
    }),
  );
}
function trees({ cards, boxes }: Area) {
  const [at, corner, uv, index]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (const [name, x, z, high, y = 0] of cards) {
    const [u0, v0, u1, v1, wide] = boxes[name] ?? [0, 0, 1, 1, 1];
    const n = at.length / 3;
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      at.push(x, y, z);
      corner.push((a - 0.5) * high * wide, b * high);
      uv.push(a ? u1 : u0, b ? v1 : v0);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setAttribute("corner", new Float32BufferAttribute(corner, 2));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
/** Low in front, one step up, and high at the back. */
function floorOf(edge: number, rise: number) {
  const flat = () => new PlaneGeometry(400, 200).rotateX(-Math.PI / 2);
  return join([
    flat().translate(0, 0, 100 + edge),
    flat().translate(0, rise, edge - 100),
    new PlaneGeometry(400, rise).translate(0, rise / 2, edge),
  ]);
}
