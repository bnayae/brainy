import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Group,
  type IUniform,
  Mesh,
  type ShaderMaterial,
  type Texture,
  Vector3,
} from "three";
import type { Blob3D } from "../street/load";
import { type Air, bodyMatter, lightMatter } from "./matter";

/** One of the shapes of cast.bin (model/vessel/pack.py), and which of its triangles belong to each of its pieces. */
function shape(file: Blob3D, id: "neu" | "gang") {
  const g = new BufferGeometry();
  const int = file[`${id}Position`] as Int16Array;
  const scale = file[`${id}Scale`] as number;
  g.setAttribute(
    "position",
    new BufferAttribute(
      Float32Array.from(int, (v) => v * scale),
      3,
    ),
  );
  g.setAttribute("normal", new BufferAttribute(file[`${id}Normal`] as Int8Array, 3, true));
  g.setAttribute("uv", new BufferAttribute(file[`${id}Uv`] as Uint16Array, 2, true));
  // Whether it glows, and which piece it is of.
  const kind = file[`${id}Kind`] as Uint8Array;
  g.setAttribute(
    "kind",
    new BufferAttribute(
      Float32Array.from(kind, (v, i) => (i % 2 ? v : v / 255)),
      2,
    ),
  );
  g.setIndex(new BufferAttribute(file[`${id}Index`] as Uint16Array, 1));
  return g;
}

/** Where the three jets of the neutrophil are, in its own measures. */
const JETS = [0, 2.1, 4.2].map(
  (a) => new Vector3(Math.cos(a) * 0.19, -0.09 + Math.sin(a) * 0.19, -1.55) as Readonly<Vector3>,
);

/** The neutrophil: the white blood cell that one is. It looks along its own z. */
export class Hero {
  readonly group = new Group();
  /** How much of a metre one of its measures is. */
  static readonly size = 0.62;
  readonly #body: Mesh<BufferGeometry, ShaderMaterial>;
  readonly #jets: Mesh<CylinderGeometry, ShaderMaterial>[];

  constructor(file: Blob3D, map: Texture, air: Air) {
    const matter = bodyMatter(air, { map });
    (matter.uniforms.uMist as IUniform).value = 0;
    this.#body = new Mesh(shape(file, "neu"), matter);
    const cone = new CylinderGeometry(0.02, 0.13, 1, 12, 4, true);
    // Its wide end is at the jet, and it points back.
    cone.translate(0, 0.5, 0).rotateX(-Math.PI / 2);
    const light = lightMatter("#38c8ff", air);
    this.#jets = JETS.map((at) => {
      const m = new Mesh(cone, light);
      m.position.copy(at);
      m.renderOrder = 4;
      return m;
    });
    this.group.add(this.#body, ...this.#jets);
    this.group.scale.setScalar(Hero.size);
  }
  /** `power`: how hard it swims, from 0 to more than 1. `narrow`: how much it is squeezed, from 0 to 1. `big`: a share of its size. */
  tick(time: number, power: number, narrow: number, big = 1) {
    const u = this.#body.material.uniforms as Record<string, IUniform>;
    const swing = Math.sin(time * 5.2);
    (u.uArms as IUniform<Vector3>).value.set(-0.16 * swing - 0.5 * power, 0.16 * swing - 0.5 * power, 0);
    (this.#jets[0]?.material.uniforms.uPower as IUniform).value = 0.25 + power * 1.1;
    const breath = 1 + 0.018 * Math.sin(time * 3.4);
    const wide = (1 - 0.5 * narrow) * breath * (1 - 0.06 * power);
    const size = Hero.size * big;
    this.group.scale.set(
      wide * size,
      (size * (1 + 0.1 * narrow)) / breath,
      size * (1 + 0.4 * narrow + 0.1 * power),
    );
  }
  dispose() {
    for (const m of [this.#body, ...this.#jets]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}

/** One of the gang: which of the three it is, where it stands in front of the gap, and how big it is. */
interface Bad {
  kind: 0 | 1 | 2;
  /** To its side, up, and into the den, in metres. */
  at: readonly [side: number, up: number, deep: number];
  size: number;
}
const gang: readonly Bad[] = [
  { kind: 0, at: [0.1, 0.35, 7.1], size: 0.98 },
  { kind: 1, at: [-1.55, -0.35, 6.5], size: 0.7 },
  { kind: 2, at: [1.6, -0.3, 6.4], size: 0.72 },
  { kind: 1, at: [1.05, 1.75, 7.9], size: 0.56 },
  { kind: 2, at: [-1.0, 1.8, 7.8], size: 0.58 },
  { kind: 0, at: [2.25, 0.85, 7.6], size: 0.5 },
];
/** The bacteria that one came for: round ones that hold on to each other. */
export class Gang {
  readonly group = new Group();
  /** Where the fuse of the biggest one burns. */
  readonly fuse = new Vector3();
  readonly #each: { mesh: Mesh<BufferGeometry, ShaderMaterial>; bad: Bad }[];
  readonly #fuse: Vector3;
  readonly #look = new Vector3();
  constructor(file: Blob3D, map: Texture, air: Air) {
    const all = shape(file, "gang");
    const kind = all.getAttribute("kind");
    const position = all.getAttribute("position") as BufferAttribute;
    const index = all.getIndex() as BufferAttribute;
    // In the file the three stand four measures apart.
    for (let i = 0; i < position.count; i++) position.setX(i, position.getX(i) - (kind.getY(i) - 2) * 4);
    const parts = [1, 2, 3].map((k) => {
      const mine: number[] = [];
      for (let i = 0; i < index.count; i += 3)
        if (kind.getY(index.getX(i)) === k) mine.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
      const g = new BufferGeometry();
      for (const n of ["position", "normal", "uv"]) g.setAttribute(n, all.getAttribute(n));
      // None of them has arms here.
      g.setAttribute(
        "kind",
        new BufferAttribute(
          Float32Array.from({ length: kind.count * 2 }, (_, i) => (i % 2 ? 0 : kind.getX(i / 2))),
          2,
        ),
      );
      g.setIndex(mine);
      return g;
    });
    const matter = bodyMatter(air, { map });
    (matter.uniforms.uMist as IUniform).value = 0;
    this.#each = gang.map((bad) => {
      const mesh = new Mesh(parts[bad.kind] as BufferGeometry, matter);
      mesh.scale.setScalar(bad.size);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return { mesh, bad };
    });
    const spark = (file.gangSparks as [number, number, number][])[0] ?? [0, 1.6, 0.6];
    this.#fuse = new Vector3(spark[0] + 4, spark[1], spark[2]);
  }
  /** They look at whoever comes. `woken`: from 0 to 1. */
  tick(time: number, at: Vector3, woken: number, tall: boolean) {
    this.#each.forEach(({ mesh, bad }, i) => {
      const [x, y, z] = bad.at;
      const hop = Math.abs(Math.sin(time * (2.1 + i * 0.13) + i)) * 0.1 * (0.4 + woken);
      // The group looks along its own z to the gap.
      // In a tall picture they stand closer, so that all of them are seen.
      mesh.position.set(x * (tall ? 0.74 : 1.25), y * (tall ? 1.12 : 0.9) + hop, -z);
      this.#look.copy(at);
      this.group.updateMatrixWorld();
      mesh.lookAt(this.#look);
      mesh.rotateZ(0.09 * Math.sin(time * 1.7 + i * 2));
      const fat = 1 + 0.03 * Math.sin(time * 4 + i);
      mesh.scale.set(bad.size * fat, bad.size / fat, bad.size * fat);
      if (i === 0) mesh.updateMatrixWorld();
      if (i === 0) this.fuse.copy(this.#fuse).applyMatrix4(mesh.matrixWorld);
    });
  }
  dispose() {
    for (const { mesh } of this.#each) mesh.geometry.dispose();
    this.#each[0]?.mesh.material.dispose();
  }
}
